// КАЗАКИ-РАЗБОЙНИКИ на движке «Захвата точек»: две базы, два флага, боты обеих команд.
// Всё остальное — из основной игры: специальности, оружие и магазин, техника, FPV-дроны, разрушаемый мир.
// Правила пока только флаги: украсть чужой флаг и принести на свою базу, пока свой флаг дома. До 3 захватов или 12 минут.
(() => {
'use strict';
const TEAM = [{ n: 'Казаки', c: '#62c6ff' }, { n: 'Разбойники', c: '#ff8067' }], CAPS = 3, TIME = 720, BOTS = 8, BACK = 20, TAKE = 28, HOME = 46;
const KR = window.KR = { on: false, starting: 0 };
let M = null, gd = 0, pickTeam = 0;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const tmOf = e => (e === P || e.t === 'a') ? M.p : 1 - M.p;                       // команда бойца: союзники игрока — его команда
const alive = c => c === P ? !P.dead : (c.st === '' && !c.gone && A.includes(c));
const atHome = f => !f.car && Math.hypot(f.x - f.hx, f.y - f.hy) < 2;
const members = () => { const l = []; if (!P.dead) l.push(P); for (const e of A) if (e.kr != null && e.st === '' && !e.gone) l.push(e); return l };
const freeNear = (x, y) => { for (let r = 0; r < 140; r += 20) for (let a = 0; a < 6.3; a += .9) { const X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (!blocked(X, Y, 14)) return { x: X, y: Y } } return { x, y } };

// --- чужое из мира убираем: в матче воюют только боты команд (враги/гражданские из генерации карты, волны, захват точек) ---
const gen0 = gen; window.gen = function (c) {
  gd++; try { gen0(c) } finally { gd-- }
  if (KR.on && M) c.o = c.o.filter(o => !(M.base.some(b => Math.hypot(o.x - b.x, o.y - b.y) < 44 && (o.t === 't' || o.t === 'r' || o.t === 'l'))));
};
const mkA0 = mkA; window.mkA = function () { const a = mkA0.apply(this, arguments); if (KR.on && gd > 0) { const i = A.indexOf(a); if (i >= 0) A.splice(i, 1) } return a };
const raid0 = raid; window.raid = function () { if (KR.on) return; return raid0.apply(this, arguments) };
const cap0 = updCap; window.updCap = function () { if (KR.on) return; return cap0.apply(this, arguments) };
const save0 = save; window.save = function () { if (KR.on) return; return save0.apply(this, arguments) };
// боты с заданием идут к цели даже без боя: союзники — через режим «держать точку», враги — доп. шагом
const think0 = think; window.think = function (e, dt) {
  think0.apply(this, arguments);
  if (KR.on && e.kr != null && e.t === 'e' && e.st === '' && !e.tgt && !e.veh && e.krGo && !(e.lk && bt - e.lk.t < 10) && Math.hypot(e.krGo.x - e.x, e.krGo.y - e.y) > 40) stepTo(e, e.krGo.x, e.krGo.y, 80, dt);
};
const resp0 = respawn; window.respawn = function () { resp0.apply(this, arguments); if (KR.on && M) { const b = M.base[M.p]; const p = freeNear(b.x, b.y + 90); P.x = p.x; P.y = p.y } };
const ng0 = newGame; window.newGame = function () { if (!KR.starting) stop(); return ng0.apply(this, arguments) };
const ld0 = load; window.load = function () { stop(); return ld0.apply(this, arguments) };

// --- матч ---
function begin(team, spec) {
  stop(); KR.on = true; KR.starting = 1; try { ng0(spec) } finally { KR.starting = 0 }
  A = A.filter(e => e.kr != null);
  const base = [{ x: POI.base[0] * T, y: POI.base[1] * T }, { x: POI.ebase[0] * T, y: POI.ebase[1] * T }].map(b => freeNear(b.x, b.y));
  M = { p: team, spec, score: [0, 0], t: TIME, base, fl: base.map((b, i) => ({ i, hx: b.x, hy: b.y, x: b.x, y: b.y, car: null, back: 0 })), spT: [0, 0], planT: 0, over: 0, kills0: P.kills | 0, log: [] };
  for (const c of chunks.values()) c.o = c.o.filter(o => !(M.base.some(b => Math.hypot(o.x - b.x, o.y - b.y) < 44 && (o.t === 't' || o.t === 'r' || o.t === 'l'))));
  const my = M.base[team], sp = freeNear(my.x, my.y + 90); P.x = sp.x; P.y = sp.y;
  SHOPS.length = 0; V.length = 0; A = A.filter(e => e.t !== 'c' || !e.job);
  CEM = [0, 1].map(i => ({ x: base[i].x, y: base[i].y + (i ? -1 : 1) * 260, n: 0, t: i === team ? 'a' : 'e' }));
  base.forEach((b, i) => {
    const d = i ? -1 : 1; SHOPS.push({ x: b.x - 73 * d, y: b.y + 60 * d });
    for (const [kind, dx, dy] of [['jeep', 170, 60], ['truck', 250, 60], ['fpv', 60, 130], ['fpv', 90, 130]]) { const q = freeNear(b.x + dx * d, b.y + dy * d); V.push(mkV(kind, q.x, q.y)) }
    for (const job of ['cmed', 'hearse']) mkJob(job, b.x + 110 * d, b.y + 130 * d, false);
  });
  if (typeof wv !== 'undefined') wv.t = 1e9;
  for (const q of QL) q.done = 1;                      // квесты основной игры (эвакуация и т.п.) в матче не нужны
  for (let tm = 0; tm < 2; tm++) for (let i = 0; i < BOTS - (tm === M.p ? 1 : 0); i++) spawnBot(tm);
  closeP(); st = 'play'; note('Казаки-разбойники: ' + TEAM[team].n + '. Украдите флаг соперника и принесите на свою базу');
}
function stop() { if (!KR.on && !M) return; KR.on = false; M = null; KR.starting = 0 }
function spawnBot(tm) {
  const own = tm === M.p, idx = A.filter(e => e.kr === tm && e.st !== 'd' && !e.gone).length, k = ['assault', 'mg', 'medic', 'scout', 'assault', 'assault', 'medic', 'assault'][idx % 8], b = M.base[tm], p = freeNear(b.x + rr(-120, 120), b.y + rr(40, 130));
  const a = mkA(own ? 'a' : 'e', p.x, p.y, undefined, { k, w: SPEC[k].w[0], mag: WPN[SPEC[k].w[0]].mag, kr: tm, hp: 100, mhp: 100, ammo: 9999, mode: 'hold', hx: b.x, hy: b.y, krGo: { x: b.x, y: b.y } });
  a.wx = a.x; a.wy = a.y; return a;
}
function say2(msg) { note(msg); M.log.push(msg) }

// --- флаги ---
function drop(f, c) { f.car = null; f.x = c.x; f.y = c.y; f.back = BACK; say2('Флаг ' + TEAM[f.i].n.toLowerCase() + ' на земле · возврат через ' + BACK + ' с') }
function ret(f) { f.car = null; f.x = f.hx; f.y = f.hy; f.back = 0 }
function steal(f, u) { f.car = u; f.back = 0; say2(TEAM[tmOf(u)].n + ' забрали флаг!'); if (u === P) note('Вы несёте вражеский флаг — доставьте его на свою базу') }
function capture(f) {
  const t = tmOf(f.car), byP = f.car === P; M.score[t]++; ret(f); say2(TEAM[t].n + ' доставили флаг! ' + M.score[0] + ':' + M.score[1]);
  if (t === M.p) { P.money += byP ? 600 : 200; rep += byP ? 10 : 4; snd('beep') }
  if (M.score[t] >= CAPS) finish(t);
}
function flags(dt) {
  for (const f of M.fl) {
    if (f.car) { if (!alive(f.car)) drop(f, f.car); else { f.x = f.car.x; f.y = f.car.y } }
    else if (!atHome(f) && (f.back -= dt) <= 0) { ret(f); say2('Флаг ' + TEAM[f.i].n.toLowerCase() + ' вернулся на базу') }
  }
  const mem = members();
  for (const f of M.fl) if (!f.car) for (const u of mem) {
    if (Math.hypot(u.x - f.x, u.y - f.y) > TAKE) continue;
    if (tmOf(u) !== f.i) { steal(f, u); break }
    if (!atHome(f)) { ret(f); say2(TEAM[f.i].n + ' вернули свой флаг'); break }
  }
  for (const f of M.fl) if (f.car) { const t = tmOf(f.car), own = M.fl[t], b = M.base[t]; if (Math.hypot(f.car.x - b.x, f.car.y - b.y) < HOME) { if (!own.car && atHome(own)) capture(f); else if (f.car === P && (M.hintT || 0) < bt) { M.hintT = bt + 4; note('Верните свой флаг для зачёта') } } }
}

// --- ИИ ботов: атакуют, защищают, прикрывают носителя, возвращают упавший флаг ---
function plan() {
  const drops = M.fl.map(f => !f.car && !atHome(f));
  for (let tm = 0; tm < 2; tm++) {
    const own = M.fl[tm], foe = M.fl[1 - tm], b = M.base[tm], bots = A.filter(e => e.kr === tm && e.st === '' && !e.gone);
    const near = drops[tm] ? bots.slice().sort((p, q) => Math.hypot(p.x - own.x, p.y - own.y) - Math.hypot(q.x - own.x, q.y - own.y)).slice(0, 2) : [];
    for (const e of bots) {
      const j = ((e.uid * 37) % 60) - 30; let g;
      if (foe.car === e) g = { x: b.x, y: b.y };
      else if (near.includes(e)) g = { x: own.x, y: own.y };
      else if (own.car && own.car.x != null && e.uid % 2 === 0) g = { x: own.car.x, y: own.car.y };
      else if (foe.car && tmOf(foe.car) === tm) g = { x: foe.car.x + j, y: foe.car.y + j };
      else if (e.uid % 3 === 0) g = { x: b.x + j * 2, y: b.y + j * 1.5 };
      else g = { x: foe.x + j, y: foe.y + j };
      e.krGo = g; e.hx = g.x; e.hy = g.y; if (e.t === 'a') { e.mode = 'hold'; e.via = 0 }
    }
  }
}
function fill(dt) {
  for (let tm = 0; tm < 2; tm++) { const n = A.filter(e => e.kr === tm && e.st !== 'd' && !e.gone).length; if (n < BOTS - (tm === M.p ? 1 : 0)) { if ((M.spT[tm] -= dt) <= 0) { M.spT[tm] = 3; spawnBot(tm) } } else M.spT[tm] = 3 }
}
function finish(w) {
  if (M.over) return; M.over = 1; M.win = w; st = 'menu'; pan = 'kr';
  const h = w < 0 ? 'НИЧЬЯ' : (w === M.p ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ'), col = w < 0 ? '#e6d36a' : TEAM[w].c;
  open(`<h2 style="color:${col}">${h}</h2><p><b style="color:${TEAM[0].c}">${TEAM[0].n} ${M.score[0]}</b> : <b style="color:${TEAM[1].c}">${M.score[1]} ${TEAM[1].n}</b></p><p>Ваши убийства: <b>${(P.kills | 0) - M.kills0}</b> · Деньги: <b>$${P.money | 0}</b></p><button onclick="KR.begin(${M.p},'${M.spec}')">Реванш</button><button onclick="KR.open()">Другая команда</button><button onclick="KR.stop();MWHome()">← Главное меню</button>`);
}
function step(dt) {
  if (!M || M.over) return;
  if ((M.t -= dt) <= 0) return finish(M.score[0] === M.score[1] ? -1 : M.score[0] > M.score[1] ? 0 : 1);
  fill(dt); if ((M.planT -= dt) <= 0) { M.planT = 1.5; plan() } flags(dt);
}
const jobs0 = ensureJobs; window.ensureJobs = function (dt) { if (!KR.on) return jobs0(dt) };
const cem0 = nearCem; window.nearCem = function (e, side) { if (!KR.on) return cem0(e, side); const t = e.cor ? (e.cor.t === 'e' ? 'e' : 'a') : side; return CEM.find(q => q.t === t) || cem0(e, side) };
if (window.Bounty?.tick) { const bt0 = Bounty.tick; Bounty.tick = function (dt) { if (!KR.on) return bt0.apply(this, arguments) } }
const upd = window.update;
window.update = function (dt) { if (KR.on) { spT = evSp = ofT = 1e9 } upd(dt); if (KR.on && M && st === 'play') step(dt) };

// --- отрисовка: поверх мира в экранных координатах (в точке, где вызывается Dmg.draw), потом HUD ---
const X = x => (x - cam.x) * cam.z + W / 2, Y = y => (y - cam.y) * cam.z + H / 2;
function flagShape(x, y, h, c, t, dead) {            // древко и полотнище, колышется
  g.strokeStyle = '#2a2d2f'; g.lineWidth = Math.max(2, h * .07); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y - h); for (let i = 1; i <= 6; i++) g.lineTo(x + i * h * .11, y - h + Math.sin(t * 5 + i * .8) * h * .05 + i * 0); for (let i = 6; i >= 0; i--) g.lineTo(x + i * h * .11, y - h * .58 + Math.sin(t * 5 + i * .8) * h * .05); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.stroke();
  if (dead) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 1, y - h * .9, h * .66, 2) }
}
const drawWorld = () => {
  if (!M) return; const Z = cam.z; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  M.base.forEach((b, i) => { g.strokeStyle = TEAM[i].c; g.globalAlpha = .45; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.arc(X(b.x), Y(b.y), HOME * Z * 1.6, 0, 6.3); g.stroke(); g.setLineDash([]); g.globalAlpha = .08; g.fillStyle = TEAM[i].c; g.fill(); g.globalAlpha = 1 });
  for (const e of A) if (e.kr != null && e.st === '' && Math.abs(e.x - cam.x) * Z < W / 2 + 30 && Math.abs(e.y - cam.y) * Z < H / 2 + 30) { const x = X(e.x), y = Y(e.y) - 19 * Z; g.fillStyle = TEAM[e.kr].c; g.beginPath(); g.moveTo(x - 4 * Z, y - 4 * Z); g.lineTo(x + 4 * Z, y - 4 * Z); g.lineTo(x, y + 2 * Z); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.stroke() }
  for (const f of M.fl) {
    const c = TEAM[f.i].c;
    if (f.car) { const q = f.car; flagShape(X(q.x) + 6 * Z, Y(q.y) - 6 * Z, 32 * Z, c, bt) }
    else if (atHome(f)) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(X(f.x), Y(f.y), 12 * Z, 6 * Z, 0, 0, 6.3); g.fill(); flagShape(X(f.x), Y(f.y), 54 * Z, c, bt) }
    else { flagShape(X(f.x), Y(f.y), 40 * Z, c, bt, 1); g.strokeStyle = '#e6d36a'; g.lineWidth = 3; g.beginPath(); g.arc(X(f.x), Y(f.y), 16 * Z, -1.57, -1.57 + 6.28 * f.back / BACK); g.stroke() }
  }
  g.restore();
};
const draw0 = Dmg.draw; Dmg.draw = function () { draw0.apply(this, arguments); if (KR.on) drawWorld() };

const arrow = (tx, ty, col, label) => {            // стрелка к цели на краю экрана
  const dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy); if (Math.abs(dx) * cam.z < W / 2 - 40 && Math.abs(dy) * cam.z < H / 2 - 40) return;
  const a = Math.atan2(dy, dx), r = Math.min(W, H) / 2 - 56, x = W / 2 + Math.cos(a) * r * W / H * .9, y = H / 2 + Math.sin(a) * r;
  g.save(); g.translate(clamp(x, 30, W - 30), clamp(y, 90, H - 70)); g.rotate(a); g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, 0); g.lineTo(-8, -9); g.lineTo(-4, 0); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.rotate(-a); g.font = '11px Consolas'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(label + ' ' + (d / T | 0) + ' м', 0, 22); g.restore();
};
const hud0 = hud; window.hud = function () {
  hud0.apply(this, arguments); if (!KR.on || !M) return;
  const mid = W / 2, m = M.p, sc = M.score, left = Math.max(0, M.t | 0), tx = ((left / 60 | 0) + '').padStart(2, '0') + ':' + (left % 60 + '').padStart(2, '0');
  pnl(mid - 190, 32, 380, 56, 1); g.textAlign = 'right'; g.font = 'bold 15px Consolas'; g.fillStyle = TEAM[0].c; g.fillText(TEAM[0].n.toUpperCase() + '  ' + sc[0], mid - 52, 54); g.textAlign = 'left'; g.fillStyle = TEAM[1].c; g.fillText(sc[1] + '  ' + TEAM[1].n.toUpperCase(), mid + 52, 54);
  g.textAlign = 'center'; g.fillStyle = '#e4e6d8'; g.font = 'bold 16px Consolas'; g.fillText(tx, mid, 54); g.textAlign = 'left'; g.font = '11px Consolas'; g.fillStyle = '#e6d36a'; g.fillText('$' + (P.money | 0), mid - 182, 82); g.textAlign = 'center';
  const own = M.fl[m], foe = M.fl[1 - m], holding = foe.car === P;
  const obj = holding ? 'Несите флаг домой' : own.car ? 'Перехватите свой флаг' : !atHome(own) ? 'Верните упавший флаг' : !atHome(foe) && !foe.car ? 'Заберите упавший флаг' : 'Заберите вражеский флаг';
  g.font = '12px Consolas'; g.fillStyle = '#d6e39a'; g.fillText(obj, mid, 78);
  for (const f of M.fl) { const x = mid + (f.i ? 150 : -150); g.fillStyle = TEAM[f.i].c; g.fillRect(x - 4, 40, 8, 8); g.font = '10px Consolas'; g.fillStyle = '#cfd6c0'; g.fillText(f.car ? 'украден' : atHome(f) ? 'дома' : 'на земле', x, 66) }
  g.textAlign = 'left';
  if (holding) arrow(M.base[m].x, M.base[m].y, TEAM[m].c, 'база'); else if (!foe.car) arrow(foe.x, foe.y, TEAM[1 - m].c, 'флаг'); else if (own.car) arrow(own.car.x, own.car.y, '#ff4040', 'носитель');
  const mw = 130, mx = W - mw - 10, my = 10, pm = (x, y) => [mx + mw / 2 + (x - P.x) / T / 3 * mw / 18, my + mw / 2 + (y - P.y) / T / 3 * mw / 18];
  M.fl.forEach(f => { const [x, y] = pm(f.x, f.y); if (Math.abs(x - mx - mw / 2) < mw / 2 - 5 && Math.abs(y - my - mw / 2) < mw / 2 - 5) { g.fillStyle = '#000'; g.fillRect(x - 3, y - 7, 6, 11); g.fillStyle = TEAM[f.i].c; g.fillRect(x - 2, y - 6, 4, 3); g.fillRect(x - 1, y - 3, 1.5, 7) } });
};
const map0 = drawMapView; window.drawMapView = function () {
  map0.apply(this, arguments); if (!KR.on || !M) return; const c = $('mc'); if (!c) return; const x = c.getContext('2d');
  M.base.forEach((b, i) => { x.strokeStyle = TEAM[i].c; x.lineWidth = 2; x.beginPath(); x.arc(b.x / T * 2, b.y / T * 2, 14, 0, 6.3); x.stroke() });
  M.fl.forEach(f => { const px = f.x / T * 2, py = f.y / T * 2; x.fillStyle = '#111'; x.fillRect(px - 2, py - 14, 3, 16); x.fillStyle = TEAM[f.i].c; x.fillRect(px + 1, py - 14, 10, 6) });
};

// --- вход: выбор команды и специальности, дальше — обычная игра ---
KR.open = () => { st = 'menu'; pan = 'kr'; open(`<h2>КАЗАКИ-РАЗБОЙНИКИ</h2><p>Захват флага на карте «Захвата точек»: обе команды — боты с вашей стороны и со стороны соперника. Украдите флаг на чужой базе и принесите на свою, пока ваш флаг дома. До ${CAPS} захватов или 12 минут.</p><p>Команда:</p><button style="border-color:${TEAM[0].c};color:${TEAM[0].c}" onclick="KR.team(0)">${TEAM[0].n}${pickTeam === 0 ? ' ✓' : ''}</button><button style="border-color:${TEAM[1].c};color:${TEAM[1].c}" onclick="KR.team(1)">${TEAM[1].n}${pickTeam === 1 ? ' ✓' : ''}</button><p>Специальность:</p>${Object.keys(SPEC).filter(k => !SPEC[k].playerOnly && k !== 'press').map(k => `<button onclick="KR.begin(${pickTeam},'${k}')">${SPEC[k].n}<br><small>${SPEC[k].w.map(w => WPN[w].n).join(', ')}</small></button>`).join('')}<br><br><button onclick="KR.stop();MWHome()">← Главное меню</button><p class="s">${DEV == 'mob' ? MOBHELP : PCHELP}</p>`) };
KR.team = t => { pickTeam = t; KR.open() };
KR.begin = begin; KR.stop = stop; KR.state = () => M; KR.frame = dt => { if (KR.on && M) step(dt) };
KR.TEAM = TEAM;
})();
