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
  A().soldier(W * .5 + fall_ * H * .12, H * .53 + fall_ * H * .12, H / 500, { rot: fall_ * 1.5, gun: fall_ < .2, blood: t > 6 }); fall(t, 1);
  if (t > 6 && t < 7.4) for (let i = 0; i < 40; i++) C(W * .5 + Math.cos(i * 2.4) * (t - 6) * (60 + i * 5), H * .42 + Math.sin(i * 2.4) * (t - 6) * 90 + (t - 6) ** 2 * 200, 2 + i % 4, '#a10d0d');
  g.restore();
  const z = Math.min(1, t / 3), r = H * (.55 - z * .22);
  g.fillStyle = '#000d'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W / 2 + r, H * .46); g.arc(W / 2, H * .46, r, 0, 7, true); g.fill(); L(W / 2 - r, H * .46, W / 2 + r, H * .46, 1.5, '#000'); L(W / 2, H * .46 - r, W / 2, H * .46 + r, 1.5, '#000'); C(W / 2, H * .46, 3, '#f22');
  L(W * .62, H * 1.1 + rec * 40, W * .52, H * .78 + rec * 40, H * .09, '#111'); arm(W * .4, H * .93 + rec * 30, -1); arm(W * .66, H * .9 + rec * 40, 1);
  if (t > 6 && t < 6.12) R(0, 0, W, H, '#ffe9b0cc');
  if (t > 6 && !M.bang) { M.bang = 1; Sniper({ x: 0, y: 0 }, { x: 1, y: 1 }, () => true, 0).update(.3) }
}
function fpMoro(t, shoot) { // кабинет глазами Фантома
  room(); A().soldier(W * .5, H * .8, H / 260, { gun: false, col: 1 }); const k = Math.min(1, t / 3);
  R(0, H * .72, W, H, '#3a2718'); R(W * (.72 - k * .14), H * .73, W * .07, H * .03, '#111'); C(W * (.8 - k * .15), H * .73, H * .035, '#c99a72');
  arm(W * .56, H * (1.2 - k * .4), 1); L(W * .56, H * (1.17 - k * .4), W * .52, H * (1.02 - k * .4), H * .05, '#15161a');
  if (shoot && t > 5 && t < 5.15) R(0, 0, W, H, '#ffe9b0cc');
}
const OUTRO = a => [
  [14, t => fpShot(t), 'Вы ловите снайпера в прицел. Выдох. Выстрел. Он ранен.'],
  [14, () => { room(); man(.5, .9, 2.1, { gun: false, blood: true, col: 1 }) }, 'Верне: «Кукловод? Я? Мне платили за каждый выстрел.»'],
  [14, () => { room(); man(.5, .9, 2.1, { gun: false, blood: true, col: 1 }) }, 'Верне: «Капитана заказал тот, кто знал место обмена.»'],
  [14, t => { room(); R(W * .35, H * .3, W * .3, H * .35, '#111'); for (let i = 0; i < 12; i++) R(W * .38 + i * W * .02, H * .48 - Math.abs(Math.sin(t * 7 + i)) * H * .1, 6, Math.abs(Math.sin(t * 7 + i)) * H * .2, '#5f8') }, 'Запись в телефоне: «Лафон не должен дойти.» Это голос Моро.'],
  [16, t => { hill(t); for (let i = 0; i < 30; i++) C(W * (.7 + Math.sin(i * 7) * .15), H * .55 - ((t * 50 + i * 19) % 180), 10 + (t * 9 + i * 5) % 30, i % 3 ? '#ff8a1ecc' : '#333c'); [.15, .25].forEach(x => man(x + t / 100, .72, .9, { walk: t * 9 })); fall(t, 1) }, 'Санаторий заминирован. Бежим!'],
  [14, t => { hill(t); A().chopper(W * (.45 + t * .02), H * (.4 - t * .012), -.08, H / 700, t); fall(t, 1) }, 'Уходим. Верне и запись с нами.'],
  [12, () => { room(); man(.3, .8, 1.5); man(.72, .8, 1.5, { gun: false, flip: true, col: 1 }) }, 'Кабинет полковника Моро. Рассвет.'],
  [8, t => fpMoro(t, a !== 1), a === 1 ? 'Моро: «Вы ничего не докажете.» Запись уже в эфире.' : 'Моро тянется к пистолету. Фантом быстрее.'],
  [14, t => { sky('#d99a6a', '#4a5a7a'); R(0, H * .76, W, H, '#1d2a1c'); [.3, .43, .57, .7].forEach(x => man(x, .68, 1, { gun: false })) }, a === 1 ? 'Суд. Моро получил пожизненное. Лафон награждён посмертно.' : 'Дело закрыли. Правду знает только отряд.']
];
function open_(shots, done) {
  if (!cv) { cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;z-index:40;width:100%;height:100%'; g = cv.getContext('2d') }
  document.body.appendChild(cv); W = cv.width = innerWidth; H = cv.height = innerHeight; Story.active = 0;
  M = { shots, i: 0, t: 0, done }; let last = performance.now(); const me = M;
  const loop = n => { if (M !== me) return; if (M.said !== M.i) { M.said = M.i; window.Voice?.amb((M.shots === INTRO ? ['rain', 'rain', null, null, null, null, 'rotor', 'wind', 'wind'] : ['wind', null, null, null, 'fire', 'rotor'])[M.i] || null); window.Voice?.say(M.shots[M.i][2]) } const dt = Math.min(.1, (n - last) / 1000); last = n; M.t += dt; const [d, draw, text] = M.shots[M.i];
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

function ending() {
  Story.active = 0; Story.ui(0); if (window.Gun) Gun.pay(1500);
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:41;background:#000d;color:#eee;display:flex;flex-direction:column;align-items:center;justify-content:center;font:18px monospace;gap:12px';
  box.innerHTML = '<p>Верне у вас в руках. Что дальше?</p>';
  ['Взять живым: пусть даёт показания', 'Бросить здесь: разберёмся сами'].forEach((s, i) => { const b = document.createElement('button'); b.textContent = s; b.style.cssText = 'padding:14px 22px;font:16px monospace'; b.onclick = () => { box.remove(); open_(OUTRO(i + 1), () => Story.stop()) }; box.appendChild(b) });
  document.body.appendChild(box);
}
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
  S.cap = add('op', 'Скала', 4.5, 21, { role: 'cmd', slot: 0 }); add('op', 'Бык', 4.5, 23.5, { role: 'breach', slot: 1 });
  const foe = (x, y, o) => add('tr', 'Охранник', x, y, Object.assign({ kind: 'rifle', w: 'ak', col: '#e8eef4', armor: 0, hp: 70, mhp: 70, ammo: 90, a: Math.PI }, o));
  [[26, 12], [30, 31], [42, 22], [52, 9], [55, 35], [66, 18], [70, 28], [80, 23]].forEach(p => foe(p[0], p[1]));
  const boss = foe(86, 22, { name: 'Снайпер Верне', hp: 160, mhp: 160, sp: 0 });
  const steps = []; let shot = 5, sn = null, alarmed = 0, mag = 25, step = 0;
  S.script = dt => {
    const p = S.player; if (p.dead) { S.fail = 'Фантом погиб.'; return }
    step -= dt; if (p.moving && step <= 0) { step = .28; steps.push([p.x, p.y]); if (steps.length > 90) steps.shift() }
    const fired = p.mag < mag; mag = p.mag; if (fired && !window.Gun?.eq.sil && !alarmed) { alarmed = 1; for (let i = 0; i < 5; i++) foe(84, 8 + i * 7); Story.api.sub('Скала', 'Тревога! Они идут на выстрелы!', '#bfe8ff') }
    if (boss.dead) return ending();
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
Story.missions[2] = { name: 'Кукловод', map, setup };
})();
