import Fastify from 'fastify';
import jwt from '@fastify/jwt';
import websocket from '@fastify/websocket';
import rateLimit from '@fastify/rate-limit';
import pg from 'pg';
import Redis from 'ioredis';
import bcrypt from 'bcryptjs';

const { DATABASE_URL, REDIS_URL, JWT_SECRET, PORT = 3000 } = process.env;
if (!DATABASE_URL || !REDIS_URL || !JWT_SECRET) {
  console.error('Нужны переменные DATABASE_URL, REDIS_URL, JWT_SECRET');
  process.exit(1);
}

const db = new pg.Pool({ connectionString: DATABASE_URL, max: 10 });
const redis = new Redis(REDIS_URL, { maxRetriesPerRequest: 3 });
const app = Fastify({ logger: true, trustProxy: true, bodyLimit: 6 * 1024 * 1024 });

await app.register(jwt, { secret: JWT_SECRET, sign: { expiresIn: '30d' } });
await app.register(rateLimit, { max: 300, timeWindow: '1 minute', redis });
await app.register(websocket, { options: { maxPayload: 2048 } });

const auth = async (req, rep) => {
  try { await req.jwtVerify(); } catch { rep.code(401).send({ error: 'Требуется вход' }); }
};
const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
const tokenFor = (u) => app.jwt.sign({ id: u.id, name: u.username });

// ---------- health ----------
app.get('/api/health', async () => {
  await db.query('SELECT 1'); await redis.ping();
  return { ok: true };
});

// ---------- аккаунты ----------
const authLimit = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };
const validCreds = (b) =>
  b && typeof b.username === 'string' && /^[\w\-]{3,24}$/.test(b.username) &&
  typeof b.password === 'string' && b.password.length >= 6 && b.password.length <= 72;

app.post('/api/auth/register', authLimit, async (req, rep) => {
  if (!validCreds(req.body)) return rep.code(400).send({ error: 'Логин 3–24 символа (буквы, цифры, _ -), пароль 6–72' });
  const { username, password } = req.body;
  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await db.query(
      'INSERT INTO users(username, pass_hash) VALUES($1,$2) RETURNING id, username', [username, hash]);
    return { token: tokenFor(rows[0]), username: rows[0].username };
  } catch (e) {
    if (e.code === '23505') return rep.code(409).send({ error: 'Такой логин уже занят' });
    throw e;
  }
});

app.post('/api/auth/login', authLimit, async (req, rep) => {
  if (!validCreds(req.body)) return rep.code(400).send({ error: 'Неверный логин или пароль' });
  const { username, password } = req.body;
  const { rows } = await db.query('SELECT * FROM users WHERE lower(username)=lower($1)', [username]);
  if (!rows[0] || !(await bcrypt.compare(password, rows[0].pass_hash)))
    return rep.code(401).send({ error: 'Неверный логин или пароль' });
  return { token: tokenFor(rows[0]), username: rows[0].username };
});

app.get('/api/me', { preHandler: auth }, async (req) => ({ id: req.user.id, username: req.user.name }));

// ---------- настройки и сохранения ----------
for (const [route, col] of [['settings', 'settings'], ['save', 'save']]) {
  app.get(`/api/${route}`, { preHandler: auth }, async (req) => {
    const { rows } = await db.query(`SELECT ${col} AS data, updated_at FROM player_data WHERE user_id=$1`, [req.user.id]);
    return { data: rows[0]?.data ?? null, updated_at: rows[0]?.updated_at ?? null };
  });
  app.put(`/api/${route}`, { preHandler: auth }, async (req, rep) => {
    const data = req.body?.data;
    if (data === undefined || typeof data !== 'object') return rep.code(400).send({ error: 'data должен быть объектом' });
    await db.query(
      `INSERT INTO player_data(user_id, ${col}) VALUES($1,$2)
       ON CONFLICT (user_id) DO UPDATE SET ${col}=EXCLUDED.${col}, updated_at=now()`,
      [req.user.id, JSON.stringify(data)]);
    return { ok: true };
  });
}
app.delete('/api/save', { preHandler: auth }, async (req) => {
  await db.query('UPDATE player_data SET save=NULL, updated_at=now() WHERE user_id=$1', [req.user.id]);
  return { ok: true };
});

// ---------- результаты, лидерборд, статистика ----------
app.post('/api/scores', { preHandler: auth }, async (req, rep) => {
  const b = req.body || {};
  const r = { kills: num(b.kills, 1e5), evac: num(b.evac, 1e4), resc: num(b.resc, 1e4),
              build: num(b.build, 1e4), sup: num(b.sup, 1e4), duration: num(b.duration, 86400 * 7) };
  const score = r.kills * 10 + r.evac * 25 + r.resc * 25 + r.build * 5 + r.sup * 5; // считает сервер
  if (score === 0) return rep.code(204).send();
  const spec = typeof b.spec === 'string' ? b.spec.slice(0, 16) : null;
  await db.query(
    `INSERT INTO runs(user_id, spec, score, kills, evac, resc, build, sup, duration)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [req.user.id, spec, score, r.kills, r.evac, r.resc, r.build, r.sup, r.duration]);
  const keys = await redis.keys('lb:*'); if (keys.length) await redis.del(keys);
  return { ok: true, score };
});

app.get('/api/leaderboard', async (req) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const key = `lb:${limit}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);
  const { rows } = await db.query(
    `SELECT u.username, MAX(r.score) AS best, SUM(r.kills)::int AS kills, COUNT(*)::int AS runs
       FROM runs r JOIN users u ON u.id=r.user_id
      GROUP BY u.username ORDER BY best DESC LIMIT $1`, [limit]);
  await redis.set(key, JSON.stringify(rows), 'EX', 10);
  return rows;
});

app.get('/api/stats', { preHandler: auth }, async (req) => {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS runs, COALESCE(SUM(kills),0)::int AS kills, COALESCE(SUM(evac),0)::int AS evac,
            COALESCE(SUM(resc),0)::int AS resc, COALESCE(SUM(build),0)::int AS build,
            COALESCE(MAX(score),0)::int AS best, COALESCE(SUM(duration),0)::int AS playtime
       FROM runs WHERE user_id=$1`, [req.user.id]);
  return rows[0];
});

// ---------- мультиплеер (WebSocket) ----------
const MAX_ROOM = 16;
const rooms = new Map(); // room -> Map(id -> {socket, name, last})
let nextId = 1;

app.get('/api/online', async () => {
  let n = 0; for (const r of rooms.values()) n += r.size;
  return { online: n };
});

app.get('/ws', { websocket: true }, (conn, req) => {
  const sock = conn.socket;
  let user;
  try { user = app.jwt.verify(String(req.query.token || '')); }
  catch { sock.close(4401, 'unauthorized'); return; }

  const roomName = String(req.query.room || 'main').replace(/[^\w\-]/g, '').slice(0, 24) || 'main';
  let room = rooms.get(roomName);
  if (!room) { room = new Map(); rooms.set(roomName, room); }
  if (room.size >= MAX_ROOM) { sock.close(4429, 'room full'); return; }

  const id = nextId++;
  const me = { sock, name: user.name, last: 0 };
  room.set(id, me);
  sock.send(JSON.stringify({ t: 'hello', id, room: roomName, players: room.size }));

  const broadcast = (msg) => {
    const s = JSON.stringify(msg);
    for (const [pid, p] of room) if (pid !== id && p.sock.readyState === 1) p.sock.send(s);
  };

  sock.on('message', (raw) => {
    const now = Date.now();
    if (now - me.last < 40) return; // не чаще ~25 пакетов/с
    me.last = now;
    let m; try { m = JSON.parse(raw.toString()); } catch { return; }
    if (m.t !== 's') return;
    const f = (v) => (Number.isFinite(+v) ? +v : 0);
    broadcast({ t: 's', id, n: me.name, x: f(m.x), y: f(m.y), a: f(m.a), hp: f(m.hp), sp: String(m.sp || '').slice(0, 16) });
  });
  sock.on('close', () => {
    room.delete(id);
    if (!room.size) rooms.delete(roomName);
    broadcast({ t: 'l', id });
  });
});

app.setErrorHandler((err, req, rep) => {
  req.log.error(err);
  rep.code(err.statusCode || 500).send({ error: err.statusCode && err.statusCode < 500 ? err.message : 'Внутренняя ошибка' });
});

await app.listen({ port: Number(PORT), host: '0.0.0.0' });
