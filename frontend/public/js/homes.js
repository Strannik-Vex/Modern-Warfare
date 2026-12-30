// Дома в глуши: семьи с детьми, интерьер, разрушаемый быт и блоки-мебель (плита, раковина, кровать, холодильник)
(() => {
'use strict';
if (!window.Dmg) return;
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a), K = Dmg.kit, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const HOUSE = new Map();                 // id → дом (только созданные чанки)
let saved = new Map(), spots = [], spotSec = null, act = null, sleep = null;

// --- блоки-мебель: у них есть здоровье, и ломаются они целиком ---
const BLK = {
  stove:  { n: 'Плита',           w: 28, h: 24, hp: 70, c: ['#cfd4d8', '#8a8f94'] },
  sink:   { n: 'Раковина',        w: 26, h: 24, hp: 55, c: ['#e4e9ec', '#9fb4c0'] },
  fridge: { n: 'Холодильник',     w: 22, h: 24, hp: 90, c: ['#e9eef1', '#aab3b8'] },
  bed:    { n: 'Кровать',         w: 30, h: 48, hp: 60, c: ['#6b4a2f', '#e6e0d2'] },
  cot:    { n: 'Детская кровать', w: 22, h: 34, hp: 40, c: ['#8a6a44', '#efe8d8'] }
};
// --- разрушаемый быт из кубиков (как декорации в damage.js) ---
const DEC = { table: [42, 26], chair: [12, 12], wardrobe: [14, 32], shelf: [10, 30], toys: [16, 10] };
const BLANKET = ['#3f6f9a', '#8a3f3f', '#4a8a5a', '#a08a3a'], WALL = ['#9a7b55', '#8a6f4e', '#a08a68', '#7d6a54'];

// --- где стоят дома: считаем заранее, чтобы они были видны на карте, даже когда чанк не создан ---
const farFromPoi = (tx, ty) => { for (const k in POI) { const p = POI[k]; if (Math.hypot(tx - p[0], ty - p[1]) < p[2] + 28) return false } return true };
function homeSpot(cx, cy) {
  const r = rng(cx * 6151 + cy * 1993 + 77 + SEC * 313); if (r() > .27) return null;
  const w = 170 + (r() * 30 | 0), h = 124 + (r() * 26 | 0), x = cx * CS + 60 + w / 2 + r() * (CS - 120 - w), y = cy * CS + 60 + h / 2 + r() * (CS - 120 - h);
  if (!farFromPoi(x / T | 0, y / T | 0)) return null;
  for (const [px, py] of [[x - w / 2 - 24, y - h / 2 - 24], [x + w / 2 + 24, y - h / 2 - 24], [x - w / 2 - 24, y + h / 2 + 44], [x + w / 2 + 24, y + h / 2 + 44], [x, y]]) { const t = baseTile(px / T | 0, py / T | 0); if (t === 1 || t === 2) return null }
  return { id: 'h' + cx + ',' + cy, key: SEC + ':h' + cx + ',' + cy, cx, cy, x, y, w, h, seed: (cx * 7919 + cy * 104729 + SEC * 31) | 0 };
}
function allSpots() { if (spotSec !== SEC) { spots = []; for (let cx = 0; cx < WT / CH; cx++) for (let cy = 0; cy < WT / CH; cy++) { const s = homeSpot(cx, cy); if (s) spots.push(s) } spotSec = SEC } return spots }

// --- планировка: кухня вдоль верхней стены, спальня справа, стол с стульями; дверь — по центру нижней стены ---
function layout(s) {
  const r = rng(s.seed + 5), W2 = s.w / 2, H2 = s.h / 2, m = 12, mir = r() < .5 ? -1 : 1, kids = fam(s).filter(k => k === 'child').length, L = [];
  const put = (k, lx, ly, w, h, o) => L.push(Object.assign({ k, lx: lx * mir, ly, w, h }, o));
  const top = -H2 + m;
  put('stove', -W2 + m + 15, top + 13, 28, 24); put('sink', -W2 + m + 15 + 29, top + 13, 26, 24); put('fridge', -W2 + m + 15 + 29 + 25, top + 13, 22, 24);
  put('bed', W2 - m - 16, top + 26, 30, 48, { col: BLANKET[r() * 4 | 0] });
  if (kids >= 1) put('cot', W2 - m - 16 - 28, top + 19, 22, 34, { col: BLANKET[r() * 4 | 0] });
  if (kids >= 2) put('cot', W2 - m - 11, top + 60, 22, 34, { col: BLANKET[r() * 4 | 0] });
  put('table', -34, H2 - m - 40, DEC.table[0], DEC.table[1]); put('chair', -66, H2 - m - 40, 12, 12); put('chair', -2, H2 - m - 40, 12, 12);
  put('wardrobe', -W2 + m + 7, 10, DEC.wardrobe[0], DEC.wardrobe[1]); put('shelf', W2 - m - 5, H2 - m - 34, DEC.shelf[0], DEC.shelf[1]);
  if (kids) put('toys', 34, H2 - m - 12, DEC.toys[0], DEC.toys[1]);
  return L;
}
function fam(s) { // состав семьи: двое взрослых, 1-3 ребёнка, иногда старик
  const r = rng(s.seed + 9), kids = 1 + (r() * 3 | 0), l = ['man', 'woman']; for (let i = 0; i < kids; i++) l.push('child'); if (r() < .3) l.push('elder'); return l;
}

// --- создание дома при генерации чанка ---
const gen0 = gen;
window.gen = function (c) {
  gen0(c); const s = homeSpot(c.cx, c.cy); if (!s) return;
  c.o = c.o.filter(o => !((o.t === 't' || o.t === 'r') && Math.abs(o.x - s.x) < s.w / 2 + 44 + o.r && Math.abs(o.y - s.y) < s.h / 2 + 44 + o.r));
  const st = saved.get(s.key), mh = 280, hp = bhp.has(s.id) ? bhp.get(s.id) : mh;
  const o = { t: 'b', id: s.id, x: s.x, y: s.y, w: s.w, h: s.h, hp, mhp: mh, col: WALL[(s.seed >>> 0) % 4], home: { key: s.key, spot: s, furn: [] } };
  c.o.push(o); (c.homes || (c.homes = [])).push(o); HOUSE.set(s.id, o);
  o.home.furn = layout(s).map((d, i) => {
    const f = { t: 'f', k: d.k, i, x: s.x + d.lx, y: s.y + d.ly, w: d.w, h: d.h, col: d.col, home: o };
    if (BLK[d.k]) { f.mhp = BLK[d.k].hp; f.hp = st ? st.hp[i] : f.mhp; f.dead = f.hp <= 0 ? 1 : 0; if (d.k === 'fridge') f.food = st ? st.food : 2 + (hash(s.cx, s.cy, 4) * 3 | 0) }
    else { f.dec = 1; f.vox = K.makeVox(d.w, d.h, 4, 'wood', () => true, '#5a4630'); if (st && st.dec[i]) { f.vox.hp.fill(0); f.vox.left = 0; f.vox.cv.getContext('2d').clearRect(0, 0, d.w, d.h) } }
    return f;
  });
  const r = rng(s.seed + 13), spawn = (kind, n) => {
    const id = 'fam' + s.key + '_' + n; if (spawnDead.has(id)) return;
    let x = 0, y = 0; for (let t = 0; t < 24; t++) { x = s.x + (r() - .5) * (s.w - 50); y = s.y + (r() - .5) * (s.h - 50) - 6; if (!o.home.furn.some(f => !f.dead && Math.abs(f.x - x) < f.w / 2 + 12 && Math.abs(f.y - y) < f.h / 2 + 12)) break }
    const a = mkA('c', x, y, id); a.k = kind; a.mode = ''; a.hx = x; a.hy = y; a.wx = x; a.wy = y; a.hid = s.id; if (kind === 'child') a.hp = 70; return a;
  };
  fam(s).forEach((k, n) => spawn(k, n));
  for (let i = 0; i < 2; i++) { const lx = s.x + (r() - .5) * (s.w - 60), ly = s.y + (r() - .5) * (s.h - 60); if (!o.home.furn.some(f => Math.abs(f.x - lx) < f.w / 2 + 10 && Math.abs(f.y - ly) < f.h / 2 + 10)) c.o.push({ t: 'l', x: lx, y: ly, k: ['ammo', 'med', 'mat', 'water'][r() * 4 | 0], n: 1 }) }
};

// --- мебель мешает проходить ---
const blocked0 = blocked;
window.blocked = function (x, y, r, vh) {
  const h = blocked0(x, y, r, vh); if (h) return h; let hit = 0;
  ncs(x, y, r + 20, c => { if (c.homes) for (const o of c.homes) if (o.hp > 0 && Math.abs(o.x - x) < o.w / 2 + r + 8 && Math.abs(o.y - y) < o.h / 2 + r + 8) for (const f of o.home.furn) {
    if (f.dead || Math.abs(f.x - x) >= f.w / 2 + r || Math.abs(f.y - y) >= f.h / 2 + r) continue;
    if (!f.dec || (f.vox.left && K.solid(f, f.vox, x, y, r))) hit = f } });
  return hit;
};

// --- повреждения ---
function breakBlock(f, byPlayer) {
  f.dead = 1; f.hp = 0; const d = BLK[f.k];
  K.debris(f.x, f.y, 40, d.c[0], 200); K.debris(f.x, f.y, 16, d.c[1], 130); K.puff(f.x, f.y, 4, 16);
  if (f.k === 'stove' && rnd() < .4) window.Gas?.cloud(f.x, f.y, 'fire');         // утечка газа
  if (f.k === 'bed' || f.k === 'cot') K.debris(f.x, f.y, 14, '#f4f0e8', 90);
  if (f.k === 'fridge') f.food = 0;
  if (byPlayer) { rep -= 1; note('Вы разрушили чужое имущество: ' + d.n.toLowerCase()) }
  for (const e of A) if (e.hid === f.home.id && e.st === '' && Math.hypot(e.x - f.x, e.y - f.y) < 320) e.pan = 4;
}
function hurtBlock(f, dmg, byPlayer, dir) {
  if (f.dead) return; f.hp -= dmg; K.debris(f.x, f.y, 2, BLK[f.k].c[0], 90, dir); if (f.hp <= 0) breakBlock(f, byPlayer);
}
function stepBullets() {
  for (const b of BL) { if (b.spent) continue;
    ncs(b.x, b.y, 4, c => { if (c.homes) for (const o of c.homes) if (o.hp > 0 && Math.abs(o.x - b.x) < o.w / 2 && Math.abs(o.y - b.y) < o.h / 2) for (const f of o.home.furn) {
      if (b.spent || f.dead || Math.abs(f.x - b.x) > f.w / 2 + 1 || Math.abs(f.y - b.y) > f.h / 2 + 1) continue;
      if (f.dec) { if (f.vox.left && K.solid(f, f.vox, b.x, b.y, 2)) { K.carve(f, f.vox, b.x, b.y, 4 + b.d * .3, b.d); b.spent = 1; b.l = 0; if (!f.vox.left) f.dead = 1 } }
      else { hurtBlock(f, b.d, b.o === P, Math.atan2(-b.vy, -b.vx)); b.spent = 1; b.l = 0 } } }) }
}
const blast0 = Dmg.blast;
Dmg.blast = function (x, y, r, d = 100) {
  blast0.call(this, x, y, r, d);
  ncs(x, y, r + 160, c => { if (c.homes) for (const o of c.homes) {
    if (o.hp <= 0 || Math.hypot(Math.max(0, Math.abs(o.x - x) - o.w / 2), Math.max(0, Math.abs(o.y - y) - o.h / 2)) > r) continue;
    const inside = Math.abs(o.x - x) < o.w / 2 + 14 && Math.abs(o.y - y) < o.h / 2 + 14;
    for (const f of o.home.furn) { if (f.dead) continue; const l = Math.hypot(f.x - x, f.y - y); if (l > r + 14 || (!inside && l > r * .6)) continue;
      if (f.dec) { K.carve(f, f.vox, x, y, r * .7, d * .8); if (!f.vox.left) f.dead = 1 } else hurtBlock(f, d * 1.2 * (1 - l / (r + 20)), false) } } });
};

// --- что можно делать с мебелью ---
const need = { stove: () => P.ration > 0 ? '[E] Приготовить еду (−1 паёк)' : '[E] Плита — нужны продукты (холодильник)', sink: () => '[E] Набрать воду (' + (P.water | 0) + '/5)', fridge: f => f.food > 0 ? '[E] Взять еду из холодильника (' + f.food + ')' : 'Холодильник пуст', bed: () => '[E] Лечь спать до 12:00', cot: () => 'Детская кроватка' };
const reach = f => Math.hypot(Math.max(0, Math.abs(P.x - f.x) - f.w / 2), Math.max(0, Math.abs(P.y - f.y) - f.h / 2));
function nearFurn() {
  let best = null, bd = 24; ncs(P.x, P.y, 60, c => { if (c.homes) for (const o of c.homes) if (o.hp > 0) for (const f of o.home.furn) if (!f.dead && !f.dec && f.k !== 'cot') { const d = reach(f); if (d < bd) { bd = d; best = f } } }); return best;
}
function use(f) {
  if (act || sleep) return;
  if (f.k === 'fridge') { if (f.food > 0) { f.food--; P.ration = (P.ration || 0) + 1; snd('beep'); note('Взята еда: ' + P.ration + ' шт.') } else note('Холодильник пуст'); return }
  if (f.k === 'stove') { if (!(P.ration > 0)) return note('Нужны продукты — загляните в холодильник'); act = { f, k: 'cook', t: 0, T: 4 }; note('Вы готовите…'); return }
  if (f.k === 'sink') { if ((P.water | 0) >= 5) return note('Вода уже набрана'); act = { f, k: 'water', t: 0, T: 1.6 }; return }
  if (f.k === 'bed') {
    if (window.MWFNet?.worldTime?.()) return note('В сетевой игре время общее — спать нельзя');
    if (typeof NIGHT !== 'undefined' && NIGHT) return note('Вечная ночь не кончится, пока жив монстр');
    if (A.some(e => e.t === 'e' && e.st !== 'd' && Math.hypot(e.x - P.x, e.y - P.y) < 650)) return note('Слишком опасно — рядом враги');
    sleep = { t: 0, T: 3.6, fired: 0 };
  }
}
function finish(a) {
  if (a.k === 'cook') { P.ration--; P.hp = Math.min(100, P.hp + 40); P.st = 100; snd('beep'); note('Горячая еда: +40 здоровья, силы восстановлены') }
  if (a.k === 'water') { P.water = Math.min(5, (P.water | 0) + 1); snd('beep'); note('Вода: ' + P.water + '/5') }
}
function stepSleep(dt) {
  sleep.t += dt;
  if (!sleep.fired && sleep.t > sleep.T / 2) { sleep.fired = 1; clock = 12; P.hp = 100; P.st = 100; P.bl = 0; wxT = Math.max(wxT, 30); note('Вы проспали до 12:00') }
  if (sleep.t > sleep.T) sleep = null;
}

// --- семья: живёт в доме, ночью спит, днём занимается делами ---
const LINES = { man: ['Мы просто хотим жить спокойно.', 'Не стреляйте в доме, прошу.'], woman: ['Дети, тише!', 'Осторожнее с мебелью…'], child: ['Мама, там военные!', 'А вы с танком приехали?', 'Не трогайте мою кроватку!'], elder: ['Эх, и в мои годы такое…', 'Заходите, чайник горячий.'] };
function family(dt) {
  const night = clock >= 22 || clock < 6;
  for (const e of A) { if (!e.hid || e.st !== '' || e.mode === 'follow' || e.pan > 0) continue; const o = HOUSE.get(e.hid); if (!o || o.hp <= 0) continue;
    const beds = o.home.furn.filter(f => (f.k === 'bed' || f.k === 'cot') && !f.dead);
    if (night && beds.length) { const b = beds[(e.uid | 0) % beds.length]; e.wx = b.x; e.wy = b.y; if (Math.hypot(e.x - b.x, e.y - b.y) < 16) { e.slp = 1; if (e.sayT <= 0 && Math.hypot(e.x - P.x, e.y - P.y) < 140 && rnd() < dt * .3) { e.say = 'Zzz…'; e.sayT = 2 } } continue }
    e.slp = 0; e.wx = clamp(e.wx, o.x - o.w / 2 + 24, o.x + o.w / 2 - 24); e.wy = clamp(e.wy, o.y - o.h / 2 + 24, o.y + o.h / 2 - 24);
    if (e.sayT <= 0 && Math.hypot(e.x - P.x, e.y - P.y) < 150 && rnd() < dt * .04) { const l = LINES[e.k] || LINES.man; e.say = l[rnd() * l.length | 0]; e.sayT = 3 }
  }
}

// --- главный шаг и обёртки игры ---
const upd = window.update;
function frame(dt, inner) {
  if (sleep) { stepSleep(dt); return }
  inner(dt); if (typeof st !== 'undefined' && st !== 'play') return;
  stepBullets(); family(dt);
  if (act) { if (P.dead || reach(act.f) > 30 || act.f.dead) { act = null } else { act.t += dt; if (act.t >= act.T) { finish(act); act = null } } }
  P.fia = null; const f = nearFurn();
  if (f && !P.veh && !P.carry && !P.dead && !sleep && (!P.ia || reach(f) < Math.hypot(P.ia.o.x - P.x, P.ia.o.y - P.y) - 6)) { P.fia = f; P.tip = need[f.k](f) }
}
window.update = dt => frame(dt, upd);
const int0 = interact; window.interact = function () { if (P.fia && !P.veh && !P.carry && !P.dead && !pan) return use(P.fia); return int0.apply(this, arguments) };

// --- отрисовка ---
const hs = hash;
function drawBlock(f) {
  const x = f.x - f.w / 2, y = f.y - f.h / 2, d = BLK[f.k], cook = act && act.f === f && act.k === 'cook', k = Math.max(0, f.hp / f.mhp);
  g.save(); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 3, y + 4, f.w, f.h);
  if (f.k === 'stove') { g.fillStyle = d.c[0]; g.fillRect(x, y, f.w, f.h); g.fillStyle = d.c[1]; g.fillRect(x + 2, y + 2, f.w - 4, f.h - 9);
    for (const [bx, by] of [[.28, .28], [.72, .28], [.28, .62], [.72, .62]]) { g.fillStyle = '#2a2d30'; g.beginPath(); g.arc(x + f.w * bx, y + (f.h - 7) * by + 2, 4.2, 0, TAU); g.fill(); g.fillStyle = cook ? `rgba(255,${110 + 60 * Math.sin(bt * 8)},40,.95)` : '#3d4146'; g.beginPath(); g.arc(x + f.w * bx, y + (f.h - 7) * by + 2, 2.6, 0, TAU); g.fill() }
    g.fillStyle = '#555b60'; for (let i = 0; i < 3; i++) g.fillRect(x + 6 + i * 8, y + f.h - 5, 3, 3);
    if (cook) for (let i = 0; i < 3; i++) { const q = (bt * .8 + i / 3) % 1; g.fillStyle = `rgba(230,235,240,${.5 * (1 - q)})`; g.beginPath(); g.arc(x + f.w * (.35 + i * .15), y - q * 16, 3 + q * 5, 0, TAU); g.fill() } }
  else if (f.k === 'sink') { g.fillStyle = d.c[0]; g.fillRect(x, y, f.w, f.h); g.fillStyle = d.c[1]; g.fillRect(x + 4, y + 5, f.w - 8, f.h - 11); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 6, y + 7, f.w - 18, 3); g.fillStyle = '#7f898f'; g.beginPath(); g.arc(x + f.w / 2, y + 3, 2.6, 0, TAU); g.fill(); g.fillRect(x + f.w / 2 - 1, y + 3, 2, 6);
    if (act && act.f === f) { g.strokeStyle = 'rgba(150,200,240,.8)'; g.beginPath(); g.arc(x + f.w / 2, y + f.h / 2 + 2, 3 + (bt * 10 % 5), 0, TAU); g.stroke() } }
  else if (f.k === 'fridge') { g.fillStyle = d.c[0]; g.fillRect(x, y, f.w, f.h); g.strokeStyle = d.c[1]; g.strokeRect(x + .5, y + .5, f.w - 1, f.h - 1); g.fillStyle = d.c[1]; g.fillRect(x + 2, y + f.h * .38, f.w - 4, 1.5); g.fillStyle = '#7f898f'; g.fillRect(x + f.w - 5, y + 4, 2, 8); g.fillRect(x + f.w - 5, y + f.h * .5, 2, 8); g.fillStyle = '#d65'; g.fillRect(x + 4, y + 4, 3, 3); g.fillStyle = '#5a8'; g.fillRect(x + 8, y + 6, 3, 3) }
  else { const cot = f.k === 'cot'; g.fillStyle = d.c[0]; g.fillRect(x, y, f.w, f.h); g.fillStyle = d.c[1]; g.fillRect(x + 2, y + 2, f.w - 4, f.h - 4); g.fillStyle = f.col; g.fillRect(x + 2, y + f.h * .36, f.w - 4, f.h * .62); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 2, y + f.h * .36, f.w - 4, 2); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(f.x - (cot ? 0 : f.w * .2), y + 8, f.w * (cot ? .3 : .22), 5, 0, 0, TAU); g.fill(); if (!cot) { g.beginPath(); g.ellipse(f.x + f.w * .2, y + 8, f.w * .22, 5, 0, 0, TAU); g.fill() } }
  if (k < .6) { g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1; for (let i = 0; i < Math.ceil((1 - k) * 6); i++) { const a = hs(i, f.i, 3), b = hs(i, f.i, 4); g.beginPath(); g.moveTo(x + a * f.w, y); g.lineTo(x + a * f.w + (b - .5) * 12, y + f.h * (.4 + b * .5)); g.stroke() } }
  if (k < 1) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, y - 6, f.w, 3); g.fillStyle = k > .5 ? '#7c4' : k > .25 ? '#ec4' : '#e54'; g.fillRect(x, y - 6, f.w * k, 3) }
  g.restore();
}
function drawRuin(f) { // сломанный блок остаётся кучей обломков, раковина — лужей
  g.save(); const d = BLK[f.k]; if (f.k === 'sink') { g.fillStyle = 'rgba(70,120,170,.45)'; g.beginPath(); g.ellipse(f.x, f.y + 4, f.w * .8, f.h * .6, 0, 0, TAU); g.fill() }
  for (let i = 0; i < 12; i++) { const a = hs(i, f.i, 5), b = hs(i, f.i, 6); g.fillStyle = i % 3 ? '#3a3630' : d.c[i % 2]; g.fillRect(f.x - f.w / 2 + a * f.w, f.y - f.h / 2 + b * f.h, 3 + a * 6, 3 + b * 5) } g.restore();
}
function interior(o) {
  const x = o.x - o.w / 2, y = o.y - o.h / 2; g.save(); g.fillStyle = '#6a5236'; g.fillRect(x + 10, y + 10, o.w - 20, o.h - 20); g.fillStyle = 'rgba(0,0,0,.16)'; for (let j = 14; j < o.h - 10; j += 9) g.fillRect(x + 10, y + j, o.w - 20, 1); for (let j = 10; j < o.h - 10; j += 9) g.fillRect(x + 10 + hs(j, o.x | 0, 2) * (o.w - 20), y + j, 1, 9);
  g.fillStyle = '#8b9499'; g.fillRect(x + 10, y + 10, o.w - 20, 42); g.fillStyle = '#7a8388'; for (let i = 0; i < (o.w - 20) / 8; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) g.fillRect(x + 10 + i * 8, y + 10 + j * 8, 8, 8);
  g.fillStyle = '#7a3b3b'; g.beginPath(); g.ellipse(o.x - 22 * Math.sign(o.home.furn.find(f => f.k === 'bed').x - o.x), o.y + 6, 34, 20, 0, 0, TAU); g.fill(); g.strokeStyle = '#d8c28a'; g.lineWidth = 1.5; g.stroke(); g.restore();
  for (const f of o.home.furn) { if (f.dead) { if (!f.dec) drawRuin(f); continue } if (f.dec) { if (f.vox.left) { g.imageSmoothingEnabled = false; g.drawImage(f.vox.cv, f.x - f.w / 2, f.y - f.h / 2) } } else drawBlock(f) }
}
const drawB0 = drawB;
window.drawB = function (o) { drawB0(o); if (o.home && o === P.inb && o.hp > 0) interior(o) };

// --- HUD: еда и вода, прогресс действий, сон, дома на миникарте ---
const hud0 = hud;
window.hud = function () {
  hud0.apply(this, arguments);
  const mw = 130, mx = W - mw - 10, my = 10;
  for (const s of allSpots()) { const dx = (s.x - P.x) / T / 3 * mw / 18, dy = (s.y - P.y) / T / 3 * mw / 18; if (Math.abs(dx) < mw / 2 - 4 && Math.abs(dy) < mw / 2 - 4) { const ruin = bhp.get(s.id) === 0; g.fillStyle = '#1b1b1b'; g.fillRect(mx + mw / 2 + dx - 3, my + mw / 2 + dy - 3, 6, 6); g.fillStyle = ruin ? '#777' : '#f0b84a'; g.fillRect(mx + mw / 2 + dx - 2, my + mw / 2 + dy - 2, 4, 4); g.fillStyle = '#b3342a'; g.fillRect(mx + mw / 2 + dx - 2, my + mw / 2 + dy - 2, 4, 1) } }
  if (P.ration > 0 || P.water > 0) { g.fillStyle = '#e8edd5'; g.font = '11px Consolas'; g.textAlign = 'right'; g.fillText('Еда: ' + (P.ration | 0) + ' · Вода: ' + (P.water | 0), mx + mw, my + mw + 30); g.textAlign = 'left' }
  if (act) { const k = act.t / act.T, bw = 160, bx = W / 2 - bw / 2, by = H * .62; pnl(bx - 8, by - 22, bw + 16, 42, .8); g.fillStyle = '#e6d36a'; g.font = '12px Consolas'; g.textAlign = 'center'; g.fillText(act.k === 'cook' ? 'Готовится еда…' : 'Набирается вода…', W / 2, by - 6); g.fillStyle = '#2b2f33'; g.fillRect(bx, by, bw, 8); g.fillStyle = '#7c4'; g.fillRect(bx, by, bw * k, 8); g.textAlign = 'left' }
  if (sleep) { const a = Math.min(1, sleep.t / 1.2, (sleep.T - sleep.t) / 1.2); g.fillStyle = `rgba(0,0,8,${Math.max(0, a)})`; g.fillRect(0, 0, W, H); g.fillStyle = `rgba(200,210,230,${Math.max(0, a)})`; g.font = '28px Consolas'; g.textAlign = 'center'; g.fillText('Zzz…', W / 2, H / 2); g.textAlign = 'left' }
};
// большая карта: те же дома, видны всегда
const map0 = drawMapView;
window.drawMapView = function () {
  map0.apply(this, arguments); const c = $('mc'); if (!c || !MAPC) return; const x = c.getContext('2d');
  for (const s of allSpots()) { const cx = s.x / T * 2, cy = s.y / T * 2, ruin = bhp.get(s.id) === 0; x.fillStyle = '#111'; x.fillRect(cx - 4, cy - 3, 8, 7); x.fillStyle = ruin ? '#777' : '#f0b84a'; x.fillRect(cx - 3, cy - 2, 6, 5); x.fillStyle = '#b3342a'; x.beginPath(); x.moveTo(cx - 4, cy - 2); x.lineTo(cx, cy - 6); x.lineTo(cx + 4, cy - 2); x.fill() }
  x.fillStyle = '#f0b84a'; x.font = '12px Consolas'; x.textAlign = 'left'; x.fillText('⌂ — дом семьи (' + allSpots().length + ')', 8, WT * 2 - 8);
};
const inv0 = inv; window.inv = function () { inv0.apply(this, arguments); if (pan === 'inv') pn.innerHTML += '<div class="s" style="margin-top:6px">Еда: ' + (P.ration | 0) + ' · Вода: ' + (P.water | 0) + '/5</div>' };

// --- сохранение и новая игра ---
window.Homes = { spots: allSpots, house: id => HOUSE.get(id), dump() { const out = {}; for (const c of chunks.values()) for (const o of c.homes || []) out[o.home.key] = { hp: o.home.furn.map(f => f.dec ? 0 : f.hp), dec: o.home.furn.map(f => f.dec && !f.vox.left ? 1 : 0), food: (o.home.furn.find(f => f.k === 'fridge') || {}).food | 0 }; for (const [k, v] of saved) if (!out[k]) out[k] = v; return out }, near: nearFurn, use, frame: dt => frame(dt, () => { }), hit: (f, d) => hurtBlock(f, d, false), get busy() { return !!(act || sleep) } };
const save0 = save; window.save = function () { const r = save0.apply(this, arguments); try { localStorage.mwfHomes = JSON.stringify({ r: P.ration | 0, s: Homes.dump() }) } catch (e) { } return r };
const load0 = load; window.load = function () { try { const d = JSON.parse(localStorage.mwfHomes || 'null'); saved = new Map(Object.entries(d ? d.s : {})); } catch (e) { saved = new Map() } const r = load0.apply(this, arguments); try { const d = JSON.parse(localStorage.mwfHomes || 'null'); if (d) P.ration = d.r } catch (e) { } return r };
const ng = newGame; window.newGame = function (...a) { saved = new Map(); HOUSE.clear(); act = sleep = null; spotSec = null; const r = ng.apply(this, a); P.ration = 0; return r };
})();
