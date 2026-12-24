// Миссия 3 «Кукловод»
(() => {
'use strict';
const Story = window.Story, TS = 32, rnd = Math.random, hyp = Math.hypot;
let cv, g, W, H, M = null;
const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h) };
const C = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() };
const A = () => Story.art;
const man = (x, y, s, o) => A().soldier(W * x, H * y, s * H / 400, o);
const sky = (a, b) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, a); q.addColorStop(1, b); R(0, 0, W, H, q) };
const fall = (t, snow) => { for (let i = 0; i < 170; i++) { const y = (i * 53 + t * (snow ? 60 : 600) * (1 + i % 3 * .3)) % H, x = (i * 97 + (snow ? Math.sin(t + i) * 30 : -t * 80) + W * 40) % W; R(x, y, snow ? 1 + i % 3 : 1, snow ? 1 + i % 3 : 12, '#dfe8f4aa') } };
const room = () => { sky('#1a1f26', '#0c0e12'); for (let i = 0; i < 4; i++) R(W * (.08 + i * .24), H * .14, W * .14, H * .28, '#2b3b52'); R(0, H * .76, W, H, '#241c16') };
const peak = (x, y, w, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(W * (x - w), H * .8); g.lineTo(W * x, H * y); g.lineTo(W * (x + w), H * .8); g.fill() };
const hill = t => { sky('#0b1224', '#3a4a6a'); C(W * .82, H * .16, H * .06, '#eef2ff'); peak(.2, .3, .35, '#27324a'); peak(.7, .22, .4, '#1f2940'); R(0, H * .78, W, H, '#c9d4e4'); R(W * .55, H * .42, W * .3, H * .2, '#171b24'); for (let i = 0; i < 7; i++) R(W * (.57 + i * .04), H * .47, W * .018, H * .05, Math.sin(t * 2 + i * 3) > .6 ? '#ffd47a' : '#0a0d14') };
// сцены: [секунды, рисунок, реплика]
const INTRO = [
  [14, t => { sky('#4a525c', '#2a2f34'); R(0, H * .72, W, H, '#1d2a1c'); R(W * .4, H * .72, W * .2, H * .07, '#4a3020'); R(W * .4, H * .72, W * .2, H * .025, '#1d4fa0'); [.16, .27, .73, .84].forEach((x, i) => man(x, .66, .9, { flip: i > 1, gun: false })); fall(t) }, 'Три дня спустя. Хороним капитана Лафона.'],
  [12, t => { sky('#4a525c', '#2a2f34'); man(.5, .95, 2.4, { gun: false }); fall(t) }, 'Фантом: «Он шёл к нам. Его ждали.»'],
  [14, () => { room(); man(.25, .78, 1.3, { gun: false }); man(.75, .78, 1.3, { gun: false, flip: true }); R(W * .4, H * .66, W * .2, H * .1, '#333'); C(W * .5, H * .69, 8, Date.now() % 900 < 450 ? '#f33' : '#500') }, 'Бык: «В кейсе с деньгами был маячок. Он всё ещё передаёт.»'],
  [12, t => { room(); R(W * .2, H * .12, W * .6, H * .56, '#0e2030'); for (let i = 0; i < 9; i++) R(W * .2, H * (.14 + i * .06), W * .6, 1, '#1d4a66'); C(W * .62, H * .3, 6 + (t * 20) % 30, '#f334'); C(W * .62, H * .3, 6, '#f33') }, 'Сова: «Сигнал из старого санатория в Альпах.»'],
  [12, () => { room(); man(.5, .8, 1.7, { gun: false, col: 1 }) }, 'Полковник Моро: «Операции не будет. Это приказ.»'],
  [12, () => { room(); [.3, .5, .7].forEach(x => man(x, .74, 1.3)) }, 'Фантом: «Значит, нас там не было.»'],
  [16, t => { hill(t); A().chopper(W * (-.2 + t / 16 * .7), H * (.3 + Math.sin(t) * .02), .04, H / 700, t); fall(t, 1) }, 'Ночь. Летим без огней.'],
  [14, t => { hill(t); [.14, .24, .34].forEach((x, i) => A().soldier(W * x + t * 8, H * .72, H / 500, { walk: t * 4 + i })); fall(t, 1) }, 'Высадка. Дальше пешком, следы заметает не сразу.'],
  [14, t => { hill(t); g.strokeStyle = '#f336'; g.beginPath(); g.moveTo(W * .7, H * .45); g.lineTo(W * (.1 + t / 30), H * .8); g.stroke(); C(W * .7, H * .45, 3 + Math.abs(Math.sin(t * 4)) * 6, '#fff'); fall(t, 1) }, 'Голос по радио: «Я вас ждал. Мой стрелок тоже.»']
];
const L = (x1, y1, x2, y2, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke() };
const arm = (x, y, side) => { L(W * (.5 + side * .55), H * 1.15, x, y, H * .17, '#141c52'); C(x, y, H * .075, '#0b0c10'); for (let i = 0; i < 4; i++) C(x - side * H * .06, y - H * .045 + i * H * .03, H * .022, '#1a1b22') };
function fpShot(t) { // выстрел глазами Фантома
  const rec = t > 6 ? Math.max(0, 1 - (t - 6) * 2) : 0, sway = t < 6 ? Math.sin(t * 2.2) * H * .03 * (1 - t / 7) : 0;
  g.save(); g.translate(sway, rec * H * .08); hill(t); const fall_ = Math.min(1, Math.max(0, (t - 6.2) / 1.2));
  const G = M.g1 && M.g1.lt <= t + .5 ? M.g1 : (M.g1 = Object.assign(Gore.scene({ k: H / 700, ground: H * .74 }), { lt: t, shot: 0 })); const gdt = t - G.lt; G.lt = t; if (gdt > 0 && gdt < .25) G.update(gdt);
  if (!G.shot && t > 6) { G.shot = 1; G.spray(W * .5, H * .45, -Math.PI / 2, 1.5, 46, 2.4); G.spray(W * .5, H * .45, Math.PI / 2, 1, 22, 1.2); G.wound('v', 0, -42, 5); G.pool(W * .5 + H * .1, H * .745, H * .09) }
  A().soldier(W * .5 + fall_ * H * .12, H * .53 + fall_ * H * .12, H / 500, { rot: fall_ * 1.5, gun: fall_ < .2, blood: t > 6, gw: G.W.v, gt: G.t }); G.draw(g); fall(t, 1);
  g.restore();
  const z = Math.min(1, t / 3), r = H * (.55 - z * .22);
  g.fillStyle = '#000d'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W / 2 + r, H * .46); g.arc(W / 2, H * .46, r, 0, 7, true); g.fill(); L(W / 2 - r, H * .46, W / 2 + r, H * .46, 1.5, '#000'); L(W / 2, H * .46 - r, W / 2, H * .46 + r, 1.5, '#000'); C(W / 2, H * .46, 3, '#f22');
  L(W * .62, H * 1.1 + rec * 40, W * .52, H * .78 + rec * 40, H * .09, '#111'); arm(W * .4, H * .93 + rec * 30, -1); arm(W * .66, H * .9 + rec * 40, 1);
  if (t > 6 && t < 6.12) R(0, 0, W, H, '#ffe9b0cc');
  if (t > 6 && !M.bang) { M.bang = 1; Sniper({ x: 0, y: 0 }, { x: 1, y: 1 }, () => true, 0).update(.3) }
}
function open_(shots, done) {
  if (!cv) { cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;z-index:40;width:100%;height:100%'; g = cv.getContext('2d') }
  document.body.appendChild(cv); W = cv.width = innerWidth; H = cv.height = innerHeight; Story.active = 0;
  M = { shots, i: 0, t: 0, done }; let last = performance.now(); const me = M;
  const loop = n => { if (M !== me) return; if (M.said !== M.i) { M.said = M.i; window.Voice?.amb((M.shots === INTRO ? ['rain', 'rain', null, null, null, null, 'rotor', 'wind', 'wind'] : ['wind', null, null, null, 'fire', 'rotor'])[M.i] || null); if (typeof M.shots[M.i][2] === 'string') window.Voice?.say(M.shots[M.i][2]) } const dt = Math.min(.1, (n - last) / 1000); last = n; M.t += dt; const [d, draw, text0] = M.shots[M.i], text = typeof text0 === 'function' ? text0(M.t) : text0; if (typeof text0 === 'function' && text && M.vsaid !== text) { M.vsaid = text; window.Voice?.say(text) }
    A().use(g); g.save(); const z = 1 + M.t / d * .08; g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2); draw(M.t); g.restore();
    R(0, 0, W, H * .09, '#000'); R(0, H * .87, W, H, '#000'); g.fillStyle = '#eee'; g.textAlign = 'center'; g.font = `${Math.max(12, W / 55)}px monospace`; g.fillText(text.slice(0, M.t * 30 | 0), W / 2, H * .93, W - 20); g.font = '12px monospace'; g.fillText('Клик — следующий слайд · Enter — пропустить всё', W / 2, H * .05);
    const f = Math.max(1 - M.t * 2, (M.t - d + .5) * 2); if (f > 0) R(0, 0, W, H, `rgba(0,0,0,${Math.min(1, f)})`);
    if (M.t >= d) { M.t = 0; if (++M.i >= M.shots.length) return close() } requestAnimationFrame(loop) };
  requestAnimationFrame(loop);
}
function close() { window.Voice?.stop(); const done = M.done; M = null; cv.remove(); done() }
addEventListener('mousedown', e => { if (!M) return; e.stopImmediatePropagation(); M.t = Math.max(M.t, M.shots[M.i][0]) }, true);
addEventListener('keydown', e => { if (!M) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.code === 'Enter') close() }, true);
Story.startM3 = () => open_(INTRO, () => Story.begin(2, 0, {}));

function map(base) {
  const m = base(), w = 110, h = 44, t = new Uint8Array(w * h).fill(9);
  Object.assign(m, { noWin: 1, w, h, t, px: w * TS, py: h * TS, props: [], sunbeams: [] });
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) t[y * w + x] = 10;
  const P = (x, y, ww, hh, kind) => m.props.push({ x: x * TS, y: y * TS, w: ww * TS, h: hh * TS, kind, low: 0, cover: 1 });
  for (let i = 0; i < 90; i++) P(12 + (i * 29 % 68), 4 + (i * 17 % 36), 1.2, 1.2, 'tree');
  for (const [x, y] of [[90, 4], [90, 16], [90, 30]]) P(x, y, 7, 8, 'hut');
  return m;
}
function setup(S, api, section) {
  const add = (team, name, x, y, o) => Story.api.addE(Object.assign({ team, name, x: x * TS, y: y * TS, a: 0, sp: 118, w: 'famas', col: '#141c52', armor: 1, hp: 100, mhp: 100, ammo: 150, gr: { frag: 0, flash: 0, gas: 0 } }, o));
  S.checkpoint = 0; S.outdoorOnly = 1; S.flashlight = false; S.exits = []; S.sniperPos = { x: 0, y: 0 }; S.map.sunbeams = []; S.alarm = 0;
  S.player = add('op', 'Фантом', 6, 22, { role: 'lead', gr: null }); S.player.mag = 25;
  S.cap = add('op', 'Скала', 4.5, 21, { role: 'cmd', slot: 0 }); add('op', 'Бык', 4.5, 23.5, { role: 'breach', slot: 1 }); add('op', 'Дым', 3.2, 22, { role: 'medic', slot: 2 }); add('op', 'Сова', 3.2, 24.5, { role: 'recon', slot: 3 });
  const foe = (x, y, o) => add('tr', 'Охранник', x, y, Object.assign({ kind: 'rifle', w: 'ak', col: '#e8eef4', armor: 0, hp: 70, mhp: 70, ammo: 90, a: Math.PI }, o));
  [[26, 12], [30, 31], [42, 22], [52, 9], [55, 35], [66, 18], [70, 28], [80, 23]].forEach(p => foe(p[0], p[1]));
  const boss = foe(86, 22, { name: 'Снайпер Верне', hp: 160, mhp: 160, sp: 0 });
  const steps = []; let shot = 5, sn = null, alarmed = 0, mag = 25, step = 0;
  S.script = dt => {
    const p = S.player; if (p.dead) { S.fail = 'Фантом погиб.'; return }
    step -= dt; if (p.moving && step <= 0) { step = .28; steps.push([p.x, p.y]); if (steps.length > 90) steps.shift() }
    const fired = p.mag < mag; mag = p.mag; if (fired && !window.Gun?.eq.sil && !alarmed) { alarmed = 1; for (let i = 0; i < 5; i++) foe(84, 8 + i * 7); Story.api.sub('Скала', 'Тревога! Они идут на выстрелы!', '#bfe8ff') }
    if (boss.dead) return caught(S);
    boss.x = 86 * TS; boss.y = 22 * TS;
    S.obj = 'Доберитесь до снайпера на востоке. Увидел блик — прячься за дерево. Глушитель не поднимает тревогу';
    if (sn && !sn.update(dt)) sn = null;
    if (p.x > 30 * TS && (shot -= dt) <= 0) { shot = 4.5;
      sn = Sniper(boss, p, o => { const d = hyp(o.x - boss.x, o.y - boss.y) || 1; if (d < 200) return true; for (let k = 20; k < 120; k += 8) if (Story.api.blocked(o.x + (boss.x - o.x) / d * k, o.y + (boss.y - o.y) / d * k, 2)) return true; return false }, 45) }
  };
  S.drawHud = (c, w, h) => {
    const sx = x => (x - S.cam.x) * S.z + w / 2, sy = y => (y - S.cam.y) * S.z + h / 2;
    c.fillStyle = '#7d8ba055'; for (const [x, y] of steps) { c.beginPath(); c.arc(sx(x), sy(y), 3 * S.z, 0, 7); c.fill() }
    if (!S.nv) { const q = c.createRadialGradient(sx(S.player.x), sy(S.player.y), 60, sx(S.player.x), sy(S.player.y), 430); q.addColorStop(0, 'rgba(8,14,40,.05)'); q.addColorStop(1, 'rgba(8,14,40,.75)'); c.fillStyle = q; c.fillRect(0, 0, w, h) }
    if (sn) sn.draw(c, sx, sy, S.z); Sniper.bleedFx(c, w, h);
    c.fillStyle = '#ffffffcc'; for (let i = 0; i < 110; i++) c.fillRect((i * 97 + Math.sin(S.time + i) * 25 + w) % w, (i * 53 + S.time * (40 + i % 5 * 12)) % h, 2, 2);
    if (shot < 1.3 && S.player.x > 30 * TS) { c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 25; c.beginPath(); c.arc(Math.max(30, Math.min(w - 30, sx(boss.x))), Math.max(90, Math.min(h - 90, sy(boss.y))), 7, 0, 7); c.fill(); c.shadowBlur = 0 }
  };
}
// ================= ФИНАЛ МИССИИ 3: допрос → побег на снегоходах → прыжок в «Чинук» =================
const cl01 = k => k < 0 ? 0 : k > 1 ? 1 : k, lerp = (a, b, k) => a + (b - a) * k, easeIO = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill() };
const PARTNER_PREF = ['Сова', 'Дым', 'Бык', 'Скала'];
// кто прыгает: если выживших больше одного — один (последний) не успевает и падает; иначе единственный выживший допрыгивает
function jumpPlan(surv) {
  const l = surv.slice(); if (l.length > 1) return { jumpers: l.map((n, i) => ({ name: n, ok: i < l.length - 1 })), fell: l[l.length - 1] };
  return { jumpers: l.map(n => ({ name: n, ok: true })), fell: null };
}
Story.m3plan = jumpPlan;

// --- Верне в зимнем камуфляже (анфас, на коленях) ---
function sniperFig(x, y, s, o = {}) {
  g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.scale(s, s);
  const white = '#dfe5ec', shade = '#aab4c2', dark = '#242a33', skin = '#c9a688', a = o.arm || 0;
  R(-46, 30, 92, 14, shade); poly([[-36, -62], [36, -62], [50, 34], [-50, 34]], white); R(-50, -8, 100, 5, shade); R(-4, -62, 8, 96, shade);
  C(0, -84, 19, '#d3ae8b'); R(-20, -76, 40, 22, dark);
  g.fillStyle = white; g.beginPath(); g.arc(0, -92, 22, Math.PI, 0); g.fill(); R(-22, -95, 44, 6, white); R(-12, -86, 8, 4, '#111'); R(4, -86, 8, 4, '#111'); R(-12, -89, 8, 2, '#b9bfc8'); R(4, -89, 8, 2, '#b9bfc8');
  if (o.gw) Gore.drawWounds(g, o.gw, o.gt || 0);
  if (a === 0) { L(-36, -52, -16, -4, 13, white); L(36, -52, 16, -4, 13, white); C(-12, -2, 8, skin); C(12, -2, 8, skin) }
  else { L(-36, -52, -22, -4, 13, white); C(-20, -2, 8, skin);
    if (a === 1) { L(36, -52, 58, -48, 13, white); C(62, -48, 8, skin); C(70, -48, 11, '#0a0a0a'); C(70, -48, 5, '#000'); R(58, -44, 22, 7, '#111') }
    else if (a === 2) { L(36, -52, 70, -54, 13, white); C(74, -54, 8, skin); R(74, -58, 60, 8, '#111'); R(74, -50, 14, 14, '#111') }
    else { L(36, -52, 22, -90, 13, white); C(20, -92, 8, skin); R(2, -100, 22, 8, '#111') } }
  g.restore();
}
// --- допрос глазами Фантома ---
function fpInterrogate(t, pn) {
  const KICK = 9, SH1 = 9.55, SH2 = 10.35, ring = t > KICK, rec = easeIO(cl01((t - 9.6) / 6));
  const tilt = ring ? lerp(-.55, -.07, rec) : Math.sin(t * .8) * .01, drop = ring ? lerp(H * .24, 0, rec) : 0;
  const fx = (k, at, f) => { if (t >= at && !M['f' + k]) { M['f' + k] = 1; try { f() } catch (e) { } } };
  fx('kick', KICK, () => { Story.sfx('hit'); Story.sfx('boom') }); fx('s1', SH1, () => Story.sfx('shot')); fx('s2', SH2, () => Story.sfx('shot')); fx('ring', SH2 + .25, () => Story.sfx('flash'));
  if (t > 12.6 && Math.floor(t) !== M.lb) { M.lb = Math.floor(t); Story.sfx('beep') }
  g.save(); g.translate(W / 2, H / 2); g.rotate(tilt); g.translate(-W / 2, -H / 2 + drop);
  room(); R(0, H * .72, W, H, '#2a1e15'); R(0, H * .71, W, 6, '#161009');
  const arm_ = t < 7.6 ? 0 : t < SH1 - .5 ? 1 : t < SH2 - .3 ? 2 : 3;      // положение руки с пистолетом
  const slump = t > SH2 ? easeIO(cl01((t - SH2) / .7)) : 0;
  const G = M.g2 && M.g2.lt <= t + .5 ? M.g2 : (M.g2 = Object.assign(Gore.scene({ k: H / 700, ground: H * .86 }), { lt: t, s1: 0, s2: 0 })); const gdt = t - G.lt; G.lt = t; if (gdt > 0 && gdt < .25) G.update(gdt);
  if (!G.s1 && t > SH1) { G.s1 = 1; if (pn) { G.spray(W * .86 - H * .03, H * .76 - H * .13, 0, 1.3, 40, .9); G.spray(W * .86, H * .76 - H * .13, Math.PI, .6, 14, .8); G.wound('p', -6, -40, 5); G.pool(W * .86, H * .87, H * .08) } }
  if (!G.s2 && t > SH2) { G.s2 = 1; G.spray(W * .5 + H * .05, H * .74 - H * .4, Math.PI, 1.4, 44, .9); G.spray(W * .5 + H * .05, H * .74 - H * .4, -Math.PI / 2, .8, 16, .9); G.wound('s', 8, -92, 4.5); G.wound('s', 0, -50, 3.5); G.pool(W * .5 + H * .06, H * .87, H * .1) }
  if (pn) { const fall_ = t > SH1 ? easeIO(cl01((t - SH1) / .55)) : 0; A().use(g); A().soldier(W * .86, H * .76 + fall_ * H * .12, H / 330, { flip: true, gun: false, rot: -fall_ * 1.5, gw: G.W.p, gt: G.t }) }
  sniperFig(W * .5 + slump * W * .02, H * .74 + slump * H * .1, H / 230, { arm: arm_, rot: slump * .8, gw: G.W.s, gt: G.t }); G.draw(g);
  if (t > SH1 && t < SH1 + .08) { C(W * .5 + H * .31, H * .74 - H * .23, H * .09, '#ffe9b0') }
  if (t > SH2 && t < SH2 + .08) { C(W * .5 + H * .05, H * .74 - H * .43, H * .07, '#ffd8a0') }
  if (t > 12.4) { const bl = Math.floor(t * 2) % 2, cx = W * .56, cy = H * .88, k = Math.min(1, (t - 12.4) / .6); R(cx - H * .07, cy - H * .035, H * .14, H * .07, '#15171c'); R(cx - H * .06, cy - H * .027, H * .12, H * .054, '#0b2b12'); g.fillStyle = bl ? '#ff3030' : '#8a1a1a'; g.font = `bold ${H * .04}px monospace`; g.textAlign = 'center'; g.fillText('00:' + String(Math.max(0, 10 - Math.floor(Math.max(0, t - 14.5)))).padStart(2, '0'), cx, cy + H * .012); C(cx + H * .075, cy - H * .035, H * .008, bl ? '#f33' : '#400'); g.globalAlpha = bl ? .35 * k : 0; C(cx, cy, H * .22, '#f22'); g.globalAlpha = 1 }
  g.restore();
  // свои руки (до удара — с пистолетом, потом опущены)
  const jolt = ring ? Math.max(0, 1 - (t - KICK) * 3) : 0;
  g.save(); g.translate((rnd() - .5) * jolt * 40, (rnd() - .5) * jolt * 40 + (ring ? H * .1 * (1 - rec) : 0)); L(W * .62, H * 1.1, W * .52, H * .8, H * .09, '#111'); arm(W * .4, H * .94, -1); arm(W * .66, H * .92, 1); g.restore();
  // нога летит в камеру
  if (t > 8.45 && t < KICK + .12) { const k = cl01((t - 8.45) / .6), q = k * k, bx = W * .5, by = H * (1.12 - q * .5), s = H * (.1 + .6 * q); g.save(); g.translate(bx, by); poly([[-s * .5, -s * .9], [s * .5, -s * .9], [s * .62, s * .2], [-s * .62, s * .2]], '#1c2027'); R(-s * .64, s * .1, s * 1.28, s * .16, '#0a0b0e'); for (let i = 0; i < 5; i++) R(-s * .4 + i * s * .2, -s * .6, s * .06, s * .5, '#2b313a'); g.restore() }
  if (t > KICK && t < KICK + .18) R(0, 0, W, H, `rgba(255,255,255,${(1 - (t - KICK) / .18) * .9})`);
  // голова кружится: тоннельное зрение
  const dizz = ring ? (1 - rec) * .75 + (t > SH2 ? .12 : 0) : 0, q = g.createRadialGradient(W / 2, H * .5, H * (.18 + .6 * (1 - dizz)), W / 2, H * .5, H * .95); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, `rgba(0,0,0,${.35 + dizz * .6})`); g.fillStyle = q; g.fillRect(0, 0, W, H);
  { const rr_ = H * (.55 + .2 * (1 - cl01((t - 6) / 2))); g.fillStyle = '#000b'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W / 2 + rr_, H * .5); g.arc(W / 2, H * .5, rr_, 0, 7, true); g.fill() }
  if (t > SH2 + .1 && t < SH2 + .5) R(0, 0, W, H, `rgba(255,255,255,${(.5 - (t - SH2 - .1)) * .5})`);
}
const interrogationCaption = pn => t => t < 3.2 ? 'Фантом: «Кто такой Кукловод? Кто заказал капитана?»' : t < 6.2 ? 'Верне: «Вы так ничего и не поняли…»' : t < 8.2 ? 'Фантом: «Руки! Покажи руки!»' : t < 12.4 ? '' : t < 14.6 ? (pn ? 'Фантом: «' + pn + '?! ' + pn + '!»' : 'Фантом: «Что он наделал?!»') : 'Телефон пикает. Десять секунд до взрывов.';
function caught(S) {
  S.script = null;
  const ops = S.ents.filter(e => e.team === 'op' && e !== S.player && !e.dead);
  const partner = PARTNER_PREF.map(n => ops.find(e => e.name === n)).find(Boolean) || null, surv = ops.filter(e => e !== partner).map(e => e.name);
  Story.active = 0; Story.ui(0);
  open_([[14, t => fpShot(t), 'Вы ловите снайпера в прицел. Выдох. Выстрел. Он ранен.'], [18.5, t => fpInterrogate(t, partner && partner.name), interrogationCaption(partner && partner.name)]], () => Story.begin(3, 0, { surv, partner: partner && partner.name }));
}
// --- «Чинук» (CH-47): вид сбоку (нос вправо, рампа слева) и сверху (рампа на запад) ---
function chinookSide(x, y, s, t, o = {}) {
  const sil = o.sil, K = c => sil ? '#120c10' : c, tilt = o.tilt || 0;
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
  poly([[-152, -30], [-134, -86], [-104, -86], [-96, -30]], K('#4a5740'));
  const body = g.createLinearGradient(0, -42, 0, 36); body.addColorStop(0, K('#7a8963')); body.addColorStop(.55, K('#57653f')); body.addColorStop(1, K('#2e3829'));
  g.fillStyle = body; g.beginPath(); g.moveTo(178, 8); g.quadraticCurveTo(184, -12, 150, -34); g.lineTo(118, -42); g.lineTo(-96, -40); g.lineTo(-152, -30); g.lineTo(-176, -12); g.lineTo(-170, 14); g.lineTo(-150, 30); g.lineTo(130, 34); g.quadraticCurveTo(172, 30, 178, 8); g.fill();
  poly([[96, -40], [104, -60], [128, -60], [132, -40]], K('#4a5740'));
  g.fillStyle = K('#40503a'); g.beginPath(); g.ellipse(8, 22, 84, 14, 0, 0, 7); g.fill();
  if (!sil) { poly([[128, -32], [156, -14], [154, -2], [122, -8]], '#a9cfe0'); poly([[128, -32], [142, -24], [134, -8], [122, -8]], '#7aa5ba'); for (let i = 0; i < 5; i++) R(-84 + i * 32, -24, 12, 12, '#1d2620'); R(-152, 3, 304, 2, '#3a4730'); R(-60, -12, 6, 22, '#2a3322'); R(-8, -12, 6, 22, '#2a3322') }
  // рампа опущена, из люка — тёплый свет
  if (!sil && o.ramp !== 0) { poly([[-176, -14], [-150, -16], [-150, 22], [-172, 22]], '#d9b070') }
  const ra = .2; g.save(); g.translate(-160, 24); g.rotate(ra); R(-96, -2, 96, 7, K('#4a5640')); R(-96, -4, 96, 3, K('#99a883')); g.restore();
  for (const [rx, ry, r] of [[-118, -86, 124], [112, -60, 118]]) { g.globalAlpha = .2; g.fillStyle = '#0b0d0a'; g.beginPath(); g.ellipse(rx, ry, r, 6, 0, 0, 7); g.fill(); g.globalAlpha = 1; for (const k of [0, 1.05, 2.1]) { const px = Math.cos(t * 28 + k) * r; L(rx - px, ry, rx + px, ry, 3.5, '#15180f') } R(rx - 5, ry - 3, 10, 6, '#20241a') }
  for (const [wx, wy, wr] of [[112, 40, 8], [-72, 42, 11]]) { L(wx, 28, wx, wy, 4, K('#222')); C(wx, wy + 2, wr, K('#111')); C(wx, wy + 2, wr * .45, K('#555')) }
  g.restore();
}
function chinookTop(c, x, y, t) {
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(18, 30, 200, 36, 0, 0, 7); c.fill();
  const gr = c.createLinearGradient(0, -34, 0, 34); gr.addColorStop(0, '#74835d'); gr.addColorStop(.5, '#59683f'); gr.addColorStop(1, '#3d4a2f');
  c.fillStyle = '#323b27'; c.beginPath(); c.moveTo(-176, -22); c.lineTo(-240, -19); c.lineTo(-240, 19); c.lineTo(-176, 22); c.fill();              // опущенная рампа
  c.fillStyle = '#d9b070'; c.fillRect(-176, -17, 14, 34); c.fillStyle = '#242c1d'; for (let i = 0; i < 6; i++) c.fillRect(-176 - i * 11, -18, 3, 36);
  c.fillStyle = gr; c.beginPath(); c.moveTo(204, 0); c.quadraticCurveTo(208, -24, 170, -31); c.lineTo(-150, -34); c.lineTo(-176, -26); c.lineTo(-176, 26); c.lineTo(-150, 34); c.lineTo(170, 31); c.quadraticCurveTo(208, 24, 204, 0); c.fill();
  c.fillStyle = '#8fb6c8'; c.beginPath(); c.moveTo(198, 0); c.quadraticCurveTo(200, -14, 172, -22); c.lineTo(160, -22); c.lineTo(160, 22); c.lineTo(172, 22); c.quadraticCurveTo(200, 14, 198, 0); c.fill();
  c.fillStyle = '#46553a'; c.fillRect(-118, -46, 70, 14); c.fillRect(-118, 32, 70, 14); c.fillStyle = '#2a3322'; c.fillRect(-60, -3, 220, 6);
  for (const hx of [118, -118]) { c.globalAlpha = .15; c.fillStyle = '#0b0d0a'; c.beginPath(); c.arc(hx, 0, 130, 0, 7); c.fill(); c.globalAlpha = 1; for (const k of [0, 2.09, 4.19]) { const a = t * (hx > 0 ? 24 : -24) + k; c.strokeStyle = '#161a12'; c.lineWidth = 5; c.beginPath(); c.moveTo(hx, 0); c.lineTo(hx + Math.cos(a) * 128, Math.sin(a) * 128); c.stroke() } c.fillStyle = '#252a1f'; c.beginPath(); c.arc(hx, 0, 9, 0, 7); c.fill() }
  c.fillStyle = 'rgba(235,242,250,.45)'; for (let i = 0; i < 46; i++) { const a = i * 2.4 + t * 3, r = 90 + (t * 130 + i * 31) % 190; c.fillRect(Math.cos(a) * r * 1.15 - 40, Math.sin(a) * r * .85, 2 + i % 3, 2) }
  c.restore();
}
Story.art.chinookSide = chinookSide;

// ================= ПОБЕГ НА СНЕГОХОДАХ (миссия-продолжение) =================
const CLIFF = 186, CLIFFX = CLIFF * TS, ycE = x => 17 + 5 * Math.sin(Math.max(x, 22) / 28), PXM = 6;
function escMap(base) {
  const m = base(), w = 216, h = 34, t = new Uint8Array(w * h).fill(9);
  Object.assign(m, { noWin: 1, w, h, t, px: w * TS, py: h * TS, props: [], sunbeams: [] });
  const half = x => x < 26 ? 8.5 : 7;
  for (let x = 2; x < CLIFF; x++) for (let y = 1; y < h - 1; y++) if (Math.abs(y - ycE(x)) < half(x)) t[y * w + x] = 10;
  for (let y = 0; y < h; y++) for (let x = CLIFF; x < w; x++) t[y * w + x] = 1;
  for (const x of [24, 25]) for (let y = 1; y < h - 1; y++) if (Math.abs(y - ycE(x)) < 8.5) t[y * w + x] = 1;   // запертые ворота
  const P = (x, y, ww, hh, kind) => m.props.push({ x: x * TS, y: y * TS, w: ww * TS, h: hh * TS, kind, low: 0, cover: 1 });
  for (let i = 0; i < 40; i++) { const x = 30 + i * 3.8, s = i % 2 ? 1 : -1; P(x, ycE(x) + s * (5.6 + (i * 7 % 3) * .4), 1.3, 1.3, 'tree') }
  for (const x of [48, 74, 99, 122, 146, 166]) P(x, ycE(x) + ((x % 2) ? 2.6 : -2.6), 1.2, 1.2, 'tree');
  for (const [x, dy] of [[8, -5.5], [14, 5.8], [19, -5.8], [6, 5.4]]) P(x, ycE(x) + dy, 1.3, 1.3, 'tree');
  return m;
}
const BO = [], DB = [], SM = [], SP = [];
function boom(S, x, y, size, safe) {
  BO.push({ x, y, t: 0, r: size, safe }); Story.sfx('boom', x, y);
  const d = hyp(x - S.player.x, y - S.player.y); S.shake = Math.max(S.shake, Math.min(15, 17 * (1 - d / 850)));
  S.scorch.push({ x, y, r: size * .55 }); if (S.scorch.length > 70) S.scorch.shift();
  for (let i = 0; i < 18; i++) { const a = rnd() * 7, v = 120 + rnd() * 380; DB.push({ x, y, z: 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, vz: 200 + rnd() * 420, life: 1.1 + rnd() * .9, sz: 2 + rnd() * 4, hot: rnd() < .5, t: 0 }) }
  for (let i = 0; i < 7; i++) SM.push({ x: x + (rnd() - .5) * size * .7, y: y + (rnd() - .5) * size * .4, z: 0, vz: 40 + rnd() * 55, r: size * (.22 + rnd() * .3), life: 2.8 + rnd() * 1.8, t: 0, d: rnd() * .35 });
  if (BO.length > 26) BO.shift(); if (DB.length > 260) DB.splice(0, DB.length - 260); if (SM.length > 120) SM.splice(0, SM.length - 120);
}
function stepFx(dt) {
  for (const b of BO) b.t += dt; for (let i = BO.length - 1; i >= 0; i--) if (BO[i].t > 1.3) BO.splice(i, 1);
  for (const d of DB) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vz -= 900 * dt; if (d.z < 0) { d.z = 0; d.vz *= -.35; d.vx *= .6; d.vy *= .6 } } for (let i = DB.length - 1; i >= 0; i--) if (DB[i].t > DB[i].life) DB.splice(i, 1);
  for (const s of SM) { s.t += dt; s.z += s.vz * dt; s.vz *= 1 - .5 * dt; s.x += 14 * dt } for (let i = SM.length - 1; i >= 0; i--) if (SM[i].t > SM[i].life) SM.splice(i, 1);
  for (const s of SP) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - 2 * dt; s.vy *= 1 - 2 * dt } for (let i = SP.length - 1; i >= 0; i--) if (SP[i].t > SP[i].life) SP.splice(i, 1);
}
function drawSled(c, x, y, a, hood, v, rider, dust) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(3, 7, 26, 11, 0, 0, 7); c.fill();
  c.fillStyle = '#0f1115'; c.fillRect(-32, -11, 18, 22); c.fillStyle = '#2a2f37'; c.fillRect(-32, -11, 18, 3); c.fillRect(-32, 8, 18, 3);
  c.fillStyle = '#23272e'; c.beginPath(); c.ellipse(-4, 0, 27, 12.5, 0, 0, 7); c.fill();
  c.fillStyle = hood; c.beginPath(); c.moveTo(6, -10); c.quadraticCurveTo(31, -9, 36, 0); c.quadraticCurveTo(31, 9, 6, 10); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(10, -7, 20, 2.5); c.fillStyle = '#9fc4d8'; c.fillRect(8, -6, 4, 12); c.fillStyle = '#fff4c8'; c.fillRect(34, -6, 3, 3); c.fillRect(34, 3, 3, 3);
  c.strokeStyle = '#111'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-6, -12); c.lineTo(22, -12); c.moveTo(-6, 12); c.lineTo(22, 12); c.stroke();
  c.restore();
  if (rider) Story.drawMan(c, Object.assign({}, rider, { x, y: y - 1, a, hidden: 0, moving: 0, dead: 0, down: 0 }));
  if (v > 40 && dust) for (let i = 0; i < 2; i++) { const b = a + Math.PI + (rnd() - .5) * .9; SP.length < 420 && SP.push({ x: x + Math.cos(a) * -26, y: y + Math.sin(a) * -26, vx: Math.cos(b) * (60 + v * .35) + (rnd() - .5) * 30, vy: Math.sin(b) * (60 + v * .35) + (rnd() - .5) * 30, t: 0, life: .45 + rnd() * .5, r: 2.5 + rnd() * 4 }) }
}
function escSetup(S, api, section) {
  const fl = S.flags, surv = fl.surv || [], yc = ycE(22) * TS;
  S.checkpoint = 0; S.outdoorOnly = 1; S.flashlight = false; S.exits = []; S.sniperPos = { x: 0, y: 0 }; S.map.sunbeams = []; S.alarm = 0; S.noRegen = 1; BO.length = DB.length = SM.length = SP.length = 0;
  const add = (team, name, x, y, o) => Story.api.addE(Object.assign({ team, name, x, y, a: 0, sp: 118, w: 'famas', col: '#141c52', armor: 1, hp: 100, mhp: 100, ammo: 150, gr: { frag: 0, flash: 0, gas: 0 } }, o));
  const ROLE = { 'Скала': ['cmd', 0, '#d8a040'], 'Бык': ['breach', 1, '#3a7ad8'], 'Дым': ['medic', 2, '#40b070'], 'Сова': ['recon', 3, '#b050c0'] };
  S.player = add('op', 'Фантом', 8.6 * TS, yc, { role: 'lead', gr: null }); S.player.mag = 25;
  const allies = surv.map((n, i) => add('op', n, (5.5 - i * .6) * TS, yc + (i % 2 ? 1 : -1) * (1.2 + i * .4) * TS, { role: ROLE[n][0], slot: ROLE[n][1] }));
  S.cap = allies[0] || S.player;
  const sleds = [S.player, ...allies].map((e, i) => ({ e, x: (11 + (i % 2) * 1.8) * TS, y: yc + [0, -2.6, 2.6, -5.2, 5.2][i] * TS, hood: i ? ROLE[e.name][2] : '#c24a1a' }));
  const sd = S.sled = { x: sleds[0].x, y: sleds[0].y, a: 0, v: 0 }, hist = []; let phase = 'yard', cd = 10, tc = 0, front = 1.5 * TS, mounted = 0, nextB = 0, nextBig = 0, tt = 0, sub = 0, flash = 0, jumped = 0;
  const say = (who, txt, col) => Story.api.sub(who, txt, col || '#bfe8ff');
  const hasAl = n => allies.find(a => a.name === n && !a.dead);
  S.objects.push({ x: sleds[0].x, y: sleds[0].y, r: 110, label: 'сесть на снегоход', fn: () => mount() });
  function mount() { if (mounted) return; mounted = 1; S.objects.length = 0; S.player.hidden = 1; S.player.w = 'm9'; allies.forEach(a => { a.hidden = 1; a.w = 'm9' }); sd.x = sleds[0].x; sd.y = sleds[0].y; hist.length = 0; say('Скала', 'Все на снегоходы! Держитесь вплотную!') }
  function openGate() {
    phase = 'chase'; tc = 0; const m = S.map; for (const x of [24, 25]) for (let y = 0; y < m.h; y++) if (m.t[y * m.w + x] === 1) m.t[y * m.w + x] = 10;
    Story.renderStatic(m); boom(S, 24.5 * TS, yc, 190, 1); boom(S, 24.5 * TS, yc - 90, 120, 1); boom(S, 24.5 * TS, yc + 90, 120, 1); S.shake = 16; flash = 1; say('Скала', 'Проход открыт! Жми, Фантом, не останавливайся!');
  }
  S.script = dt => {
    S.esc = { phase, front, cd, mounted };
    const p = S.player; if (p.dead) { S.fail = 'Фантом погиб.'; return } if (jumped) return; tt += dt; stepFx(dt); if (flash > 0) flash -= dt * 1.6;
    const sp = Math.abs(sd.v);
    if (phase === 'yard') { cd -= dt; S.obj = mounted ? `Взрыв через ${Math.max(0, Math.ceil(cd))} с — разгоняйтесь: W — газ, A/D — руль` : `Сядьте на снегоход (E) — взрыв через ${Math.max(0, Math.ceil(cd))} с`; if (cd <= 0) { if (!mounted) { S.fail = 'Не успели сесть на снегоходы.'; return } openGate() } }
    else if (phase === 'chase') {
      tc += dt; front += (150 + Math.min(80, tc * 4)) * dt; const dist = Math.max(0, (CLIFFX - sd.x) / PXM | 0);
      S.obj = `До обрыва: ${dist} м · не останавливайтесь — W газ, A/D руль`;
      const T = [[1.2, 'Скала', 'Центр, вызываю эвакуацию! Мы уходим от серии взрывов, координаты по маяку!'], [4.2, 'Центр', 'Принято. Борт «Чинук» вылетел, до вас две минуты. Ищите открытую площадку!'], [7.2, 'Бык', 'Позади всё горит! Не тормозите!'], [10, 'Центр', 'Борт будет над обрывом через тридцать секунд. Рампа открыта. Прыгайте — второго захода не будет!'], [13.5, 'Пилот', 'Вижу вас! Держу борт над пропастью, давайте!'], [16, 'Скала', 'Впереди обрыв! Разгоняемся и прыгаем!']];
      while (sub < T.length && tc >= T[sub][0]) { const [, w, tx] = T[sub++]; if (w === 'Бык' && !hasAl('Бык')) continue; if (w === 'Скала' && !hasAl('Скала')) { say('Фантом', tx.replace('Скала', ''), '#ffe08a'); continue } say(w, tx, w === 'Центр' || w === 'Пилот' ? '#ffe08a' : '#bfe8ff') }
      // цепочка взрывов идёт по пятам
      nextB -= dt; if (nextB <= 0) { nextB = .13 + rnd() * .12; const fx = Math.max(2 * TS, Math.min(front - rnd() * 150, (mounted ? sd.x : p.x) - 120 - rnd() * 40)), fy = ycE(fx / TS) * TS + (rnd() - .5) * 11 * TS; boom(S, fx, fy, 70 + rnd() * 70) }
      nextBig -= dt; if (nextBig <= 0) { nextBig = .85 + rnd() * .6; const bx = Math.min(front, sd.x - 200 - rnd() * 260); boom(S, bx, ycE(bx / TS) * TS + (rnd() - .5) * 5 * TS, 140 + rnd() * 60) }
      if (mounted && sp > 140 && rnd() < dt * 2.2) { const bx = sd.x - 110 - rnd() * 90, by = sd.y + (rnd() < .5 ? -1 : 1) * (70 + rnd() * 70); if (!Story.blocked(bx, by, 6)) boom(S, bx, by, 60 + rnd() * 40) }  // близкие, но не задевающие
      if (!mounted) { if (front > p.x - 20) { S.fail = 'Взрывы накрыли отряд.'; return } }
      else if (front > sd.x - 30 || (sp < 110 && BO.some(b => !b.safe && b.t < .5 && hyp(b.x - sd.x, b.y - sd.y) < b.r * 1.05))) { Story.api.kill(p, null, 'blast'); S.fail = 'Взрывы накрыли отряд: нельзя останавливаться!'; return }
    }
    if (!mounted) return;
    // --- управление снегоходом ---
    const up = keys.KeyW || keys.ArrowUp, dn = keys.KeyS || keys.ArrowDown, lf = keys.KeyA || keys.ArrowLeft, rt = keys.KeyD || keys.ArrowRight;
    sd.v = Math.max(0, Math.min(400, sd.v + ((up ? 310 : 0) - (dn ? 440 : 0) - 60) * dt)); sd.a += ((rt ? 1 : 0) - (lf ? 1 : 0)) * 2.4 * dt * Math.min(1, sd.v / 110);
    const nx = sd.x + Math.cos(sd.a) * sd.v * dt, ny = sd.y + Math.sin(sd.a) * sd.v * dt;
    if (!Story.blocked(nx, ny, 11)) { sd.x = nx; sd.y = ny } else if (!Story.blocked(nx, sd.y, 11)) { sd.x = nx; sd.v *= .6 } else if (!Story.blocked(sd.x, ny, 11)) { sd.y = ny; sd.v *= .6 } else { sd.v *= .3; S.shake = Math.max(S.shake, 6) }
    if (sd.x > 30 * TS && phase === 'chase') { /* поворот к трассе помогает не застрять */ const ty = ycE(sd.x / TS) * TS; sd.y += (ty - sd.y) * Math.min(1, dt * .25) }
    p.x = sd.x; p.y = sd.y; p.hidden = 1; p.cd = 9; p.moving = 0; if (!hist.length || hyp(hist[0].x - sd.x, hist[0].y - sd.y) > 7) { hist.unshift({ x: sd.x, y: sd.y, a: sd.a }); if (hist.length > 300) hist.pop() }
    allies.forEach((a, i) => { const h = hist[Math.min(hist.length - 1, 7 * (i + 1) + 2)] || sd, off = (i % 2 ? 1 : -1) * (22 + i * 4); a.x = h.x - Math.sin(h.a) * off; a.y = h.y + Math.cos(h.a) * off; a.a = h.a; a.hidden = 1; a.state = 'idle'; a.sled = { v: sd.v } });
    if (phase === 'chase' && sd.x >= CLIFFX - TS) {
      if (sd.v >= 150) { jumped = 1; startJump(S, surv, fl.partner) } else S.fail = 'Не хватило скорости: снегоход рухнул в пропасть.'
    }
  };
  S.drawWorldFx = c => {
    const t = S.time;
    // пропасть, туман, «Чинук» над обрывом
    const ab = c.createLinearGradient(CLIFFX, 0, CLIFFX + 700, 0); ab.addColorStop(0, '#05070a'); ab.addColorStop(1, '#10151c'); c.fillStyle = ab; c.fillRect(CLIFFX, 0, S.map.px - CLIFFX, S.map.py);
    c.fillStyle = '#e8eef5'; c.fillRect(CLIFFX - 8, 0, 8, S.map.py); c.fillStyle = 'rgba(190,205,225,.12)'; for (let i = 0; i < 14; i++) { const yy = (i * 97 + t * 9) % S.map.py; c.beginPath(); c.ellipse(CLIFFX + 160 + Math.sin(t * .3 + i) * 90, yy, 240, 22, 0, 0, 7); c.fill() }
    const hx = CLIFFX + 65 + 240, hy = ycE(CLIFF) * TS; if (Math.abs(sd.x - hx) < 1500) { chinookTop(c, hx + Math.sin(t * 1.3) * 3, hy + Math.cos(t * .9) * 5, t); if (window.Voice && phase === 'chase') Voice.amb(sd.x > CLIFFX - 1300 ? 'rotor' : null) }
    for (const s of SP) { c.globalAlpha = Math.max(0, .55 * (1 - s.t / s.life)); c.fillStyle = '#f2f6fb'; c.beginPath(); c.arc(s.x, s.y, s.r * (1 + s.t), 0, 7); c.fill() } c.globalAlpha = 1;
    // колея
    if (hist.length > 2) { c.strokeStyle = 'rgba(70,85,105,.45)'; c.lineWidth = 3; for (const o of [-8, 8]) { c.beginPath(); hist.slice(0, 200).forEach((h, i) => { const X = h.x - Math.sin(h.a) * o, Y = h.y + Math.cos(h.a) * o; i ? c.lineTo(X, Y) : c.moveTo(X, Y) }); c.stroke() } }
    if (!mounted) { sleds.forEach((s, i) => drawSled(c, s.x, s.y, 0, s.hood, 0, null, 0)); return }
    allies.forEach((a, i) => drawSled(c, a.x, a.y, a.a, sleds[i + 1].hood, sd.v, a, 1));
    // фары
    c.save(); c.globalCompositeOperation = 'lighter'; const fg = c.createRadialGradient(sd.x, sd.y, 6, sd.x, sd.y, 260); fg.addColorStop(0, 'rgba(255,244,200,.34)'); fg.addColorStop(1, 'rgba(255,244,200,0)'); c.fillStyle = fg; c.beginPath(); c.moveTo(sd.x, sd.y); c.arc(sd.x, sd.y, 260, sd.a - .3, sd.a + .3); c.closePath(); c.fill(); c.restore();
    drawSled(c, sd.x, sd.y, sd.a, sleds[0].hood, sd.v, S.player, 1);
  };
  S.drawHud = (c, w, h) => {
    const sx = x => (x - S.cam.x) * S.z + w / 2, sy = y => (y - S.cam.y) * S.z + h / 2, z = S.z;
    const q = c.createRadialGradient(sx(S.player.x), sy(S.player.y), 90, sx(S.player.x), sy(S.player.y), 520); q.addColorStop(0, 'rgba(6,10,30,.04)'); q.addColorStop(1, 'rgba(6,10,30,.78)'); c.fillStyle = q; c.fillRect(0, 0, w, h);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const b of BO) { const k = b.t, a = Math.max(0, 1 - k / 1.1), X = sx(b.x), Y = sy(b.y); if (X < -500 || X > w + 500) continue;
      const gl = c.createRadialGradient(X, Y, 0, X, Y, b.r * 4.2 * z); gl.addColorStop(0, `rgba(255,170,70,${.5 * a})`); gl.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = gl; c.beginPath(); c.arc(X, Y, b.r * 4.2 * z, 0, 7); c.fill();
      const rr_ = b.r * (.35 + .95 * (1 - Math.pow(1 - Math.min(1, k / .55), 2))) * z, fb = c.createRadialGradient(X, Y - rr_ * .15, 0, X, Y - rr_ * .15, rr_); fb.addColorStop(0, `rgba(255,252,225,${a})`); fb.addColorStop(.3, `rgba(255,205,90,${a})`); fb.addColorStop(.62, `rgba(255,110,24,${a * .85})`); fb.addColorStop(1, 'rgba(140,30,8,0)'); c.fillStyle = fb; c.beginPath(); c.arc(X, Y - rr_ * .15, rr_, 0, 7); c.fill();
      if (k < .7) { c.strokeStyle = `rgba(255,240,220,${(1 - k / .7) * .7})`; c.lineWidth = 3 * z; c.beginPath(); c.ellipse(X, Y, b.r * 2.6 * (k / .7) * z, b.r * 1.5 * (k / .7) * z, 0, 0, 7); c.stroke() } }
    for (const d of DB) { const X = sx(d.x), Y = sy(d.y) - d.z * z, a = 1 - d.t / d.life; if (d.hot) { c.fillStyle = `rgba(255,160,60,${a * .9})`; c.beginPath(); c.arc(X, Y, (d.sz + 1) * z, 0, 7); c.fill() } }
    c.restore();
    for (const s of SM) { const X = sx(s.x), Y = sy(s.y) - s.z * z, k = Math.max(0, s.t - s.d) / s.life; if (k <= 0) continue; const R_ = s.r * (.6 + k * 1.6) * z, gs = c.createRadialGradient(X, Y, 0, X, Y, R_); gs.addColorStop(0, `rgba(36,34,34,${.55 * (1 - k)})`); gs.addColorStop(1, 'rgba(36,34,34,0)'); c.fillStyle = gs; c.beginPath(); c.arc(X, Y, R_, 0, 7); c.fill() }
    for (const d of DB) { if (d.hot) continue; const X = sx(d.x), Y = sy(d.y) - d.z * z; c.fillStyle = `rgba(20,20,24,${1 - d.t / d.life})`; c.fillRect(X - d.sz * z / 2, Y - d.sz * z / 2, d.sz * z, d.sz * z); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(X - d.sz * z / 2, sy(d.y), d.sz * z, d.sz * z * .5) }
    c.fillStyle = '#ffffffcc'; for (let i = 0; i < 90; i++) c.fillRect((i * 97 + Math.sin(S.time + i) * 25 + w) % w, (i * 53 + S.time * (60 + i % 5 * 20)) % h, 2, 2);
    if (flash > 0) { c.fillStyle = `rgba(255,235,200,${Math.min(.8, flash)})`; c.fillRect(0, 0, w, h) }
    if (mounted) { const bw = 190, bx = w / 2 - bw / 2, by = h - 58; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(bx - 8, by - 20, bw + 16, 44); c.fillStyle = '#9fb0bd'; c.font = '11px monospace'; c.textAlign = 'left'; c.fillText('СКОРОСТЬ', bx, by - 6); c.fillStyle = '#2b2f33'; c.fillRect(bx, by, bw, 10); c.fillStyle = sd.v > 150 ? '#4fcf6a' : '#e0a040'; c.fillRect(bx, by, bw * sd.v / 400, 10); c.fillStyle = '#fff'; c.fillRect(bx + bw * 150 / 400 - 1, by - 3, 2, 16) }
    if (phase === 'yard' && cd < 10) { c.textAlign = 'center'; c.fillStyle = cd < 4 && Math.floor(cd * 3) % 2 ? '#ff4040' : '#ffd060'; c.font = 'bold 54px monospace'; c.fillText(String(Math.max(0, Math.ceil(cd))), w / 2, h * .22); c.font = '14px monospace'; c.fillStyle = '#fff'; c.fillText('до взрывов', w / 2, h * .22 + 22); c.textAlign = 'left' }
  };
}
// ================= ПРЫЖОК К «ЧИНУКУ» (вид сбоку) =================
const HOODS = { 'Фантом': '#c24a1a', 'Скала': '#d8a040', 'Бык': '#3a7ad8', 'Дым': '#40b070', 'Сова': '#b050c0' };
const geo = () => { const s = H / 560, hx = W * .76, hy = H * .47; return { s, hx, hy, X0: W * .40, Y0: H * .64, RX: hx - 254 * s, RY: hy + 43 * s } };
function sledSide(x, y, rot, s, hood) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.fillStyle = '#0f1115'; g.beginPath(); g.ellipse(-26, 6, 24, 9, 0, 0, 7); g.fill(); R(-6, 8, 64, 5, '#d9dde2');
  g.fillStyle = '#2a2f37'; g.beginPath(); g.ellipse(2, -2, 36, 12, 0, 0, 7); g.fill();
  g.fillStyle = hood; g.beginPath(); g.moveTo(8, -12); g.quadraticCurveTo(46, -12, 52, 0); g.lineTo(8, 4); g.closePath(); g.fill(); R(12, -22, 6, 11, '#9fc4d8'); R(50, -5, 4, 4, '#fff4c8');
  g.restore();
}
function man_(x, y, k, o) { Story.art.use(g); Story.art.soldier(x, y, k, Object.assign({ gun: false }, o)) }
function leap(u, who, G) {
  const rs = H / 1900, tA = 1.5, vx = (G.RX - G.X0) / 1.05, vy0 = -210 * G.s, gr = 700 * G.s, tj = .25, dj = .5, hood = HOODS[who.name] || '#888';
  const sledAt = tau => ({ x: G.X0 + vx * tau, y: G.Y0 + vy0 * tau + .5 * gr * tau * tau });
  let jx, jy, jrot = 0, rv = 1, hang = 0;                                   // положение бойца
  if (u < tA) { const k = u / tA, x = lerp(-W * .14, G.X0, k * k); sledSide(x, G.Y0 - 14 * G.s, 0, G.s, hood); man_(x - 6, G.Y0 - 40 * G.s, rs * 1.5, {}); if (rnd() < .7) SP2(x - 30 * G.s, G.Y0, x); return }
  const tau = u - tA, sl = sledAt(tau0(tau, tj)), s0 = sledAt(tj);
  // снегоход: до прыжка несёт бойца, после — улетает и падает
  const sk = sledAt(tau); if (sk.y < H + 160) sledSide(sk.x, sk.y - 14 * G.s, Math.min(1.6, tau * (tau > tj ? 1.5 : .1)), G.s, hood);
  if (tau < tj) { jx = sk.x - 6; jy = sk.y - 40 * G.s } else {
    const k = cl01((tau - tj) / dj), tx = who.ok ? G.RX - 6 * G.s : G.RX - 64 * G.s, ty = who.ok ? G.RY + 24 * G.s : G.RY + 60 * G.s;
    jx = lerp(s0.x - 6, tx, k); jy = lerp(s0.y - 40 * G.s, ty, k) - 70 * G.s * Math.sin(k * Math.PI); jrot = k * -.5;
    const ua = tj + dj;
    if (tau > ua) {
      const w = tau - ua;
      if (who.ok) { hang = 1; if (w < .45) { jx = tx; jy = ty + Math.sin(w * 14) * 2 } else { const q = easeIO(cl01((w - .45) / .9)); jx = lerp(tx, G.RX + 110 * G.s, q); jy = lerp(ty, G.RY - 26 * G.s, q); jrot = 0; if (q >= 1) rv = 0 } }
      else { jx = tx - 40 * w; jy = ty + 360 * G.s * w + 330 * G.s * w * w; jrot = -.5 + w * 4.2; rv = 1 - .55 * cl01(w / 1.6); if (jy > H + 150) rv = 0 }
    }
  }
  if (rv > 0) { man_(jx, jy, rs * 1.5 * rv, { rot: jrot }); g.fillStyle = '#eee'; g.font = `${Math.max(11, H / 60)}px monospace`; g.textAlign = 'center'; if (rv > .8) g.fillText(who.name, jx, jy - 90 * rs * 1.5 - 6) }
  if (hang && rv > 0) { g.strokeStyle = '#0b0c10'; g.lineWidth = 5; g.beginPath(); g.moveTo(jx, jy - 55 * rs * 1.5); g.lineTo(G.RX + 2, G.RY - 4); g.stroke() }
}
const tau0 = (tau, tj) => Math.min(tau, tj);
const SP2 = (x, y, vx) => { g.fillStyle = 'rgba(240,246,252,.8)'; for (let i = 0; i < 3; i++) g.fillRect(x - rnd() * 60, y + rnd() * 6 - 10, 3 + rnd() * 4, 3 + rnd() * 3) };
function cliffScene(t) {
  const G = geo(); sky('#1a2740', '#7e8fae'); C(W * .85, H * .16, H * .05, '#eef2ff');
  g.fillStyle = '#27324a'; g.beginPath(); g.moveTo(W * .05, H * .7); g.lineTo(W * .22, H * .3); g.lineTo(W * .45, H * .7); g.fill(); g.fillStyle = '#1b2539'; g.beginPath(); g.moveTo(W * .55, H * .8); g.lineTo(W * .8, H * .36); g.lineTo(W * 1.1, H * .8); g.fill();
  const ab = g.createLinearGradient(0, G.Y0, 0, H); ab.addColorStop(0, '#0b1018'); ab.addColorStop(1, '#030507'); R(G.X0, G.Y0, W, H, ab);
  g.fillStyle = 'rgba(200,215,235,.14)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(W * (.6 + Math.sin(t * .3 + i) * .15), H * (.74 + i * .04), W * .26, H * .02, 0, 0, 7); g.fill() }
  g.fillStyle = '#dce5ee'; g.fillRect(0, G.Y0, G.X0, H); R(0, G.Y0, G.X0, 8, '#f3f7fb'); g.fillStyle = '#c4cfdc'; g.beginPath(); g.moveTo(G.X0, G.Y0); g.lineTo(G.X0 + 14, G.Y0 + 34); g.lineTo(G.X0 - 10, G.Y0 + 70); g.lineTo(G.X0 - 6, H); g.lineTo(G.X0 - 80, H); g.lineTo(G.X0 - 80, G.Y0); g.fill();
  chinookSide(G.hx + Math.sin(t * 1.3) * 3, G.hy + Math.cos(t * .9) * 5, G.s, t, { ramp: 1, tilt: Math.sin(t * .7) * .01 }); return G;
}
function crew(G) { man_(G.RX + 70 * G.s, G.RY - 24 * G.s, H / 1900 * 1.5, { flip: true, gun: false }) }
function jumpShot(t, jumpers, mode) {
  const G = cliffScene(t); g.save(); if (t < 8) { /* лёгкая тряска ветром */ g.translate((rnd() - .5) * 1.4, (rnd() - .5) * 1.4) } crew(G);
  jumpers.forEach((j, i) => { const u = t - (mode ? .6 + i * 4 : 0); if (u >= 0) leap(u, j, G) });
  g.restore(); fall(t, 1);
}
const cap1 = t => t < 2.6 ? 'Фантом: «Разгоняйся! Ещё! Ещё!»' : t < 4.3 ? 'Фантом: «Прыгаем!»' : t < 5.6 ? 'Фантом: «Держусь!!!»' : 'Пилот: «Взял! Затаскиваем!»';
const cap2 = js => t => { const i = Math.floor((t - .6) / 4), j = js[Math.max(0, Math.min(js.length - 1, i))], u = t - .6 - i * 4; if (t < .6) return 'Пилот: «Следующий! Рампа держится!»'; return u < 2.5 ? j.name + ': «Прыгаю!»' : j.ok ? 'Пилот: «Есть! На борту!»' : j.name + ': «А-а-а-а-а-а-а!!!»' };
function bay(t, oks, fell) {
  R(0, 0, W, H, '#161a14'); const lamp = .35 + .25 * Math.sin(t * 6); R(0, 0, W, H, `rgba(160,20,10,${lamp * .25})`); R(0, H * .12, W, H * .06, '#232a20'); R(0, H * .74, W, H, '#10130e');
  for (let i = 0; i < 6; i++) R(W * (.08 + i * .16), H * .2, W * .06, H * .22, '#0d110c');
  const crew_ = ['Фантом', ...oks]; crew_.forEach((n, i) => { man_(W * (.2 + i * .16), H * .7, H / 520, { gun: false, blood: n === 'Фантом' }); g.fillStyle = '#ddd'; g.font = `${Math.max(11, H / 55)}px monospace`; g.textAlign = 'center'; g.fillText(n, W * (.2 + i * .16), H * .88) });
  if (fell) { g.globalAlpha = .45; R(W * (.2 + crew_.length * .16) - H * .05, H * .72, H * .1, H * .02, '#555'); g.globalAlpha = 1 }
  g.globalAlpha = .5; g.fillStyle = '#000'; g.fillRect(0, 0, W, H * .05); g.globalAlpha = 1;
}
function sunset(t) {
  sky('#26124a', '#f08a4a'); const sg = g.createRadialGradient(W * .68, H * .62, 0, W * .68, H * .62, H * .6); sg.addColorStop(0, 'rgba(255,220,140,.95)'); sg.addColorStop(.3, 'rgba(255,150,70,.5)'); sg.addColorStop(1, 'rgba(255,100,40,0)'); R(0, 0, W, H, sg); C(W * .68, H * .62, H * .085, '#ffe6a8');
  g.fillStyle = 'rgba(255,170,120,.3)'; for (let i = 0; i < 5; i++) R(W * (.05 + i * .2) + (t * 8) % 40, H * (.22 + i * .05), W * .18, 5, 'rgba(255,170,120,.3)');
  g.fillStyle = '#3a1a40'; g.beginPath(); g.moveTo(0, H * .8); for (let x = 0; x <= W; x += W / 24) g.lineTo(x, H * (.62 - .06 * Math.abs(Math.sin(x * .004)) - .05 * Math.sin(x * .011))); g.lineTo(W, H * .8); g.fill();
  g.fillStyle = '#1f0f26'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += W / 30) g.lineTo(x, H * (.78 - .07 * Math.abs(Math.sin(x * .007 + 1)))); g.lineTo(W, H); g.fill();
  const k = t / 12, cx = W * (.22 + .5 * k), cy = H * (.5 - .1 * k + Math.sin(t * 1.2) * .01); chinookSide(cx, cy, H / 1100 * (1 - .25 * k), t, { sil: 1, ramp: 0, tilt: -.04 });
}
function startJump(S, surv, partner) {
  Story.active = 0; Story.ui(0); window.Voice?.amb(null);
  const plan = jumpPlan(surv), oks = plan.jumpers.filter(j => j.ok).map(j => j.name), js = plan.jumpers;
  const shots = [[8, t => jumpShot(t, [{ name: 'Фантом', ok: true }], 0), cap1]];
  if (js.length) shots.push([1 + 4 * js.length, t => jumpShot(t, js, 1), cap2(js)]);
  shots.push([7, t => bay(t, oks, plan.fell), plan.fell ? 'Пилот: «Мы его потеряли. Нет времени его оплакивать — уходим!»' : js.length ? 'Пилот: «Все на борту. Уходим!»' : 'Пилот: «Больше никого? Держитесь, уходим.»']);
  shots.push([12, sunset, 'Вертолёт уходит в закат. Кукловод остался вопросом без ответа.']);
  open_(shots, () => finish(plan, partner));
}
function finish(plan, partner) {
  if (window.Gun) Gun.pay(1500); window.Voice?.stop();
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:41;background:#000e;color:#e8eef2;display:flex;flex-direction:column;align-items:center;justify-content:center;font:16px Consolas,monospace;gap:10px;text-align:center';
  const lines = [`На борту: <b>${['Фантом', ...plan.jumpers.filter(j => j.ok).map(j => j.name)].join(', ')}</b>`, partner ? `Убит выстрелом Верне: <b>${partner}</b>` : '', plan.fell ? `Не успел допрыгнуть: <b>${plan.fell}</b>` : '', 'Награда: <b>$1500</b>'].filter(Boolean);
  box.innerHTML = `<div style="font-size:12px;color:#8aa;letter-spacing:3px">МИССИЯ 3 ВЫПОЛНЕНА</div><div style="font-size:28px;margin:4px 0 10px">КУКЛОВОД</div><div style="line-height:1.8">${lines.join('<br>')}</div>`;
  const b = document.createElement('button'); b.textContent = 'В главное меню'; b.style.cssText = 'margin-top:14px;padding:12px 22px;font:16px monospace;cursor:pointer'; b.onclick = () => { box.remove(); Story.stop() }; box.appendChild(b); document.body.appendChild(box);
}
Story.missions[3] = { name: 'Побег с Альп', map: escMap, setup: escSetup };
Story.m3 = { jumpPlan, caught };
Story.missions[2] = { name: 'Кукловод', map, setup };
})();
