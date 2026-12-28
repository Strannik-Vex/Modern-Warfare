// Поддержка и предложения игроков: подача, голосование, статусы и ответы разработчиков.
export const KINDS = ['idea', 'bug', 'balance', 'content', 'other'];
export const STATUSES = ['new', 'planned', 'progress', 'done', 'declined'];
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\r\n/g, '\n').trim().slice(0, max);

// проверка и очистка тела запроса; возвращает { error } или { value }
export function cleanFeedback(b) {
  if (!b || typeof b !== 'object') return { error: 'Пустой запрос' };
  const kind = KINDS.includes(b.kind) ? b.kind : 'idea', title = clean(b.title, 80), body = clean(b.body, 2000), contact = clean(b.contact, 80);
  if (title.length < 4) return { error: 'Заголовок: минимум 4 символа' };
  if (body.length < 10) return { error: 'Опишите подробнее: минимум 10 символов' };
  return { value: { kind, title, body, contact } };
}
export const isAdmin = (name, env = process.env.ADMIN_USERS) => !!name && String(env || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean).includes(String(name).toLowerCase());

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS feedback (
  id BIGSERIAL PRIMARY KEY, user_id INT REFERENCES users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, contact TEXT,
  status TEXT NOT NULL DEFAULT 'new', reply TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS feedback_votes (
  feedback_id BIGINT NOT NULL REFERENCES feedback(id) ON DELETE CASCADE, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (feedback_id, user_id));
CREATE INDEX IF NOT EXISTS feedback_created_idx ON feedback (created_at DESC);`;

export async function registerFeedback(app, { db, auth }) {
  await db.query(SCHEMA);
  const who = async req => { try { await req.jwtVerify(); return req.user } catch { return null } };
  const lim = n => ({ config: { rateLimit: { max: n, timeWindow: '1 hour' } } });

  app.post('/api/feedback', { preHandler: auth, ...lim(6) }, async (req, rep) => {
    const r = cleanFeedback(req.body); if (r.error) return rep.code(400).send({ error: r.error });
    const { kind, title, body, contact } = r.value;
    const dup = await db.query(`SELECT 1 FROM feedback WHERE user_id=$1 AND lower(title)=lower($2) AND created_at > now() - interval '1 day'`, [req.user.id, title]);
    if (dup.rowCount) return rep.code(409).send({ error: 'Такое обращение уже отправлено' });
    const { rows } = await db.query('INSERT INTO feedback(user_id,kind,title,body,contact) VALUES($1,$2,$3,$4,$5) RETURNING id', [req.user.id, kind, title, body, contact || null]);
    return { ok: true, id: rows[0].id };
  });

  app.get('/api/feedback', async req => {
    const u = await who(req), q = req.query || {}, limit = Math.min(100, Math.max(1, Number(q.limit) || 40));
    const where = [], args = [u?.id ?? 0];
    if (KINDS.includes(q.kind)) { args.push(q.kind); where.push(`f.kind=$${args.length}`) }
    if (STATUSES.includes(q.status)) { args.push(q.status); where.push(`f.status=$${args.length}`) }
    if (q.mine && u) where.push('f.user_id=$1');
    args.push(limit);
    const order = q.sort === 'new' ? 'f.created_at DESC' : 'votes DESC, f.created_at DESC';
    const { rows } = await db.query(
      `SELECT f.id, f.kind, f.title, f.body, f.status, f.reply, f.created_at, COALESCE(u.username,'—') AS author,
              (SELECT COUNT(*)::int FROM feedback_votes v WHERE v.feedback_id=f.id) AS votes,
              EXISTS(SELECT 1 FROM feedback_votes v WHERE v.feedback_id=f.id AND v.user_id=$1) AS voted,
              (f.user_id=$1) AS mine
         FROM feedback f LEFT JOIN users u ON u.id=f.user_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
        ORDER BY ${order} LIMIT $${args.length}`, args);
    return { items: rows, admin: isAdmin(u?.name) };
  });

  app.post('/api/feedback/:id/vote', { preHandler: auth, ...lim(120) }, async (req, rep) => {
    const id = Number(req.params.id); if (!Number.isInteger(id)) return rep.code(400).send({ error: 'Неверный id' });
    const ex = await db.query('SELECT 1 FROM feedback WHERE id=$1', [id]); if (!ex.rowCount) return rep.code(404).send({ error: 'Не найдено' });
    const del = await db.query('DELETE FROM feedback_votes WHERE feedback_id=$1 AND user_id=$2', [id, req.user.id]);
    if (!del.rowCount) await db.query('INSERT INTO feedback_votes(feedback_id,user_id) VALUES($1,$2)', [id, req.user.id]);
    const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM feedback_votes WHERE feedback_id=$1', [id]);
    return { voted: !del.rowCount, votes: rows[0].n };
  });

  app.patch('/api/admin/feedback/:id', { preHandler: auth }, async (req, rep) => {
    if (!isAdmin(req.user.name)) return rep.code(403).send({ error: 'Только для администраторов' });
    const id = Number(req.params.id), b = req.body || {}; if (!Number.isInteger(id)) return rep.code(400).send({ error: 'Неверный id' });
    const status = STATUSES.includes(b.status) ? b.status : null, reply = b.reply === undefined ? undefined : clean(b.reply, 1000);
    const { rowCount } = await db.query(`UPDATE feedback SET status=COALESCE($2,status), reply=CASE WHEN $3::boolean THEN $4 ELSE reply END, updated_at=now() WHERE id=$1`, [id, status, reply !== undefined, reply ?? null]);
    return rowCount ? { ok: true } : rep.code(404).send({ error: 'Не найдено' });
  });
}
