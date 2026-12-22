// Миссия 2 «Обмен» и убийство ножом со спины (V)
(() => {
'use strict';
const Story = window.Story, TAU = Math.PI * 2, rnd = Math.random, hyp = Math.hypot;
let cv, g, W, H;
function screen() { if (!cv) { cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;z-index:40;width:100%;height:100%;cursor:crosshair'; g = cv.getContext('2d') } document.body.appendChild(cv); W = cv.width = innerWidth; H = cv.height = innerHeight }
const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h) };
const C = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() };
const L = (x, y, a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke() };
const T = (s, y = H - 60, size = 20) => { g.font = size + 'px monospace'; g.textAlign = 'center'; R(W / 2 - g.measureText(s).width / 2 - 10, y - size, g.measureText(s).width + 20, size * 1.5, '#000a'); g.fillStyle = '#eee'; g.fillText(s, W / 2, y) };
function hand(x, y, blood) { L(x, H + 80, x, y, 90, '#27333f'); C(x, y, 52, '#c99a72'); for (let i = -2; i < 2; i++) L(x + i * 24 + 12, y, x + i * 30 + 15, y - 85, 21, '#c99a72'); if (blood) for (let i = 0; i < 14; i++) C(x + Math.sin(i * 7) * 45, y - 30 + Math.cos(i * 5) * 55, 5 + i % 5 * 2, '#8b0b0bcc') }

// --- нож: анимация от первого лица, игра на паузе ---
function knifeDraw(t) {
  R(0, 0, W, H, '#05070ad0'); const s = Math.min(1, t / .45), x = W / 2 + (1 - s) * W * .4;
  C(W / 2, H * .38, 90, '#161b20'); R(W / 2 - 150, H * .5, 300, H, '#161b20');
  L(x, H * .56, x - 120, H * .47, 22, '#cfd6dc'); hand(x + 60, H * .66, t > .5);
  if (t > .45) for (let i = 0; i < 60; i++) { const a = i * 2.4, d = (t - .45) * (90 + i * 7); C(W / 2 + Math.cos(a) * d, H * .48 + Math.sin(a) * d * .6 + (t - .45) ** 2 * 250, 3 + i % 6, '#a10d0d') }
}
let knife = 0;
addEventListener('keydown', ev => {
  if (ev.code !== 'KeyV' || knife || !Story.active) return;
  const S = Story.get(); if (!S || S.menuOpen || !S.player || S.player.dead) return;
  const p = S.player, e = S.ents.find(e => { if (e.team !== 'tr' || e.dead || e.hidden || (e.disg && !e.revealed)) return false; const d = hyp(p.x - e.x, p.y - e.y); return d < 46 && Math.cos(Math.atan2(p.y - e.y, p.x - e.x) - e.a) < -.35 });
  if (!e) return;
  Story.api.kill(e, p, 'knife'); knife = { t: 0, last: performance.now() }; screen();
});
const frame = Story.frame;
Story.frame = t => {
  if (!knife) return frame(t);
  const n = performance.now(); knife.t += Math.min(.05, (n - knife.last) / 1000); knife.last = n; knifeDraw(knife.t);
  if (knife.t > 1.6) { knife = 0; cv.remove() }
};

// --- миссия 2 ---
let M = null; const K = {}; let mx = 0, my = 0, click = 0;
const on = (ev, f) => addEventListener(ev, e => { if (M) { f(e); e.stopImmediatePropagation(); e.preventDefault() } }, true);
on('keydown', e => { K[e.code] = 1; if (e.code === 'Escape') quit(); if (e.code === 'Enter' && M.ph < 3) next(3) });
on('keyup', e => K[e.code] = 0);
on('mousemove', e => { mx = e.clientX; my = e.clientY }); on('mousedown', () => click = 1); on('mouseup', () => click = 0);
function quit() { M = null; cv.remove() }
function next(p) { M.ph = p; M.t = 0; if (p === 3) { quit(); Story.begin(1, 0, {}) } }
function end(win, why) { M.ph = 8; M.t = 0; M.win = win; M.why = why }

function man(x, y, a, col) { g.save(); g.translate(x, y); g.rotate(a); C(-2, 0, 13, col); L(2, 9, 16, 6, 6, '#c99a72'); L(6, 5, 30, 4, 5, '#111'); C(2, 0, 8, '#1d2730'); g.restore() }
function heli(t) {
  R(0, 0, W, H, '#6f8aa3');
  if (t < 9) { // салон
    R(0, H * .15, W, H * .7, '#232b26'); R(W * .3, H * .2, W * .4, H * .45, '#8fb0c8');
    man(W * .28, H * .7, 0, '#1b2a3a'); const s = t < 5 ? 0 : (t - 5) * 260;
    C(W * .72, H * .55, 40, '#c99a72'); R(W * .68, H * .62, 80, 150, '#1b2a3a');
    R(W * .66 - s * .5, H * .55 + s * s / 500, 34, 7, '#eee'); C(W * .66 - s * .5, H * .555 + s * s / 500, 4, '#f70');
    T(t < 5 ? 'Бык закуривает…' : '…и бросает сигару вниз');
  } else { // вид сверху: РПГ и штопор
    R(0, 0, W, H, '#31502c'); const hit = t > 12, a = hit ? (t - 12) ** 2 * 2 : 0, hx = W / 2, hy = H / 2;
    g.save(); g.translate(hx, hy); g.rotate(a); R(-150, -9, 110, 18, '#3d4a38'); C(20, 0, 55, '#48573f'); L(-120, 0, 160, 0, 8, '#1116'); L(20, -140, 20, 140, 8, '#1116'); if (hit) C(-140, 0, 25 + rnd() * 20, '#f80'); g.restore();
    const k = Math.min(1, (t - 9) / 3), x = (hx - 140) * k, y = H + (hy - H) * k;
    for (let i = 0; i < 30; i++) C(x * i / 30, H + (y - H) * i / 30, 5 + (30 - i) * .4, '#ddd9');
    if (!hit) C(x, y, 7, '#222'); T(hit ? 'Хвост подбит! Нас крутит!' : 'РПГ!');
  }
}
function crash(t) {
  if (t < 4) { g.save(); g.translate(W / 2, H / 2); g.rotate(Math.sin(t * 5) * t * .5); g.translate(Math.sin(t * 17) * 50 - W / 2, Math.cos(t * 13) * 50 - H / 2); R(-200, -200, W + 400, H + 400, '#232b26'); R(W * .2, H * .2, W * .6, H * .4, '#8fb0c8'); R(0, H * .75, W, H, '#151a17'); g.restore(); T('Держись!') }
  else if (t < 6) { R(0, 0, W, H, '#000'); if (t < 4.3) R(0, 0, W, H, '#fff') }
  else { // очнулись: руки в фокусе, фон размыт
    g.filter = 'blur(9px)'; R(0, 0, W, H / 2, '#8a95a0'); R(0, H / 2, W, H, '#34402c'); C(W * .75, H * .4, 90, '#f80'); C(W * .2, H * .45, 70, '#333');
    if (t > 11) { const k = Math.min(1, (t - 11) / 2); C(W / 2, H * .5 - k * 90, 30 + k * 40, '#c99a72'); R(W / 2 - 40 - k * 40, H * .53 - k * 30, 80 + k * 80, 250, '#1b2a3a'); C(W / 2 + 15, H * .48 - k * 90, 18, '#900') }
    g.filter = 'none'; const up = Math.min(1, Math.max(0, (t - 8) / 2)); hand(W * .3, H * (1.4 - up * .6), 1); hand(W * .7, H * (1.4 - up * .6), 1);
    const eye = Math.min(1, (t - 6) / 2.5); R(0, 0, W, H / 2 * (1 - eye), '#000'); R(0, H - H / 2 * (1 - eye), W, H / 2, '#000');
    if (t > 12) T('Сова: «Фантом! Террористы уводят капитана!»');
  }
}
function forest() { R(0, 0, W, H, '#2c4a27'); for (let i = 0; i < 40; i++) { const x = (i * 197) % W, y = (i * 131) % H; if (Math.abs(y - H / 2) > 130) C(x, y, 34, '#1b3318') } }
function play(dt) {
  M.t += dt; const t = M.t, ph = M.ph; g.clearRect(0, 0, W, H);
  if (ph === 0) { heli(t); if (t > 16) next(1) }
  else if (ph === 1) { crash(t); if (t > 15) next(2) }
  else if (ph === 2) { forest(); const x = Math.min(W / 2, t * W / 7); R(x - 60, H / 2 - 32, 120, 64, '#6b6a45'); R(x + 5, H / 2 - 26, 30, 52, '#223'); R(W * .75, H / 2 - 110, 130, 100, '#5a3d24'); T('Леса Франции. Хамви везёт нас к избушке лесника.'); if (t > 8) next(3) }
  else if (ph === 6) { // прыжок и взрыв
    R(0, 0, W, H, '#8fb0c8'); R(0, H * .75, W * .3, H, '#3a2f22'); const x = W * .45 + t * 40, y = H * .45 - t * 25;
    R(x - 40, y - 190, 160, 45, '#48573f'); L(x, y - 150, x, y + 90, 4, '#c8b88a'); for (let i = 0; i < 7; i++) L(x, y - 110 + i * 30, x + 30, y - 110 + i * 30, 3, '#c8b88a'); man(x + 8, y, -1.57, '#1b2a3a'); if (M.ally) man(x + 8, y + 70, -1.57, '#24435c');
    if (t > 1) C(W * .15, H * .75, Math.min(W * .35, (t - 1) * 260), '#f80c'); if (t > 6) end(1, M.ally ? 'Мы улетели вдвоём.' : 'Улетел только Фантом.');
  } else { R(0, 0, W, H, '#000'); T(M.win ? 'МИССИЯ 2 ВЫПОЛНЕНА' : 'МИССИЯ ПРОВАЛЕНА', H / 2 - 40, 32); T(M.why, H / 2 + 10); T(M.win ? 'Esc — в меню' : 'Esc — в меню', H / 2 + 60, 16); }
  if (M && M.ph < 3) T('Enter — пропустить', 30, 13);
}
const overlay = (ph, extra) => { screen(); M = Object.assign({ ph, t: 0 }, extra); for (const k in K) K[k] = 0; click = 0; let last = performance.now(); const loop = n => { if (!M) return; play(Math.min(.05, (n - last) / 1000)); last = n; requestAnimationFrame(loop) }; requestAnimationFrame(loop) };
Story.startM2 = () => overlay(0);

// --- игровая часть на движке миссии 1 ---
const TS = 32, BLUE = '#1b2a3a';
// вытянутое извилистое ущелье
const cy = x => 20 + 9 * Math.sin((x - 22) / 24), END = 212;
function map(base) {
  const m = base(), w = 222, h = 40, t = new Uint8Array(w * h).fill(9);
  Object.assign(m, { w, h, t, px: w * TS, py: h * TS, props: [], sunbeams: [] });
  for (let x = 1; x < w - 1; x++) for (let y = 1; y < h - 1; y++) {
    const d = y - cy(x), half = x > 205 ? 6 : 8 + 2 * Math.sin(x / 9);
    if (Math.abs(d) < half) t[y * w + x] = x > END + 2 ? 5 : Math.abs(d) < 2 ? 4 : 7;
  }
  const P = (x, y, ww, hh, kind) => m.props.push({ x: x * TS, y: y * TS, w: ww * TS, h: hh * TS, kind, low: 0, cover: 1 });
  P(5, cy(5) - 7, 6, 4, 'hut'); P(11, cy(11) + 3, 2.4, 2.8, 'policecar');
  for (let x = 30; x < 206; x += 3) for (const k of [0, 1]) P(x + k, cy(x) + (k ? 1 : -1) * (3 + (x * 7 + k * 3) % 4), 1.2, 1.2, 'tree');
  return m;
}
// напряжённая музыка: басовый пульс и тревожные ноты
let au = null, beat = null;
function music(on) {
  clearInterval(beat); beat = null; if (!on) return;
  au = au || new AudioContext(); au.resume(); let i = 0;
  const note = (f, d, v, type) => { const o = au.createOscillator(), g = au.createGain(), n = au.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g).connect(au.destination); o.start(n); o.stop(n + d) };
  beat = setInterval(() => {
    if (!Story.active) return music(0);
    const S = Story.get(); if (!S || S.fail || S.menuOpen) return;
    note([55, 55, 58.3, 55, 55, 55, 65.4, 62][i % 8], .22, .12, 'sawtooth');
    if (i % 4 === 0) note(41, .3, .25, 'sine');
    if (i % 16 > 11) note(440 + (i % 2) * 26, .15, .04, 'square');
    i++;
  }, 210);
}
function setup(S, api, section) {
  const add = (team, name, x, y, o) => Story.api.addE(Object.assign({ team, name, x: x * TS, y: y * TS, a: 0, sp: 118, w: 'famas', col: BLUE, armor: 1, hp: 100, mhp: 100, ammo: 120, gr: { frag: 0, flash: 0, gas: 0 } }, o));
  S.checkpoint = section; S.outdoorOnly = 1; S.flashlight = false; S.exits = []; S.map.sunbeams = []; S.sniperPos = { x: 0, y: 0 };
  const x0 = section ? 15 : 9;
  S.player = add('op', 'Фантом', x0, cy(x0), { role: 'lead', gr: null }); S.player.mag = 25;
  S.cap = add('op', 'Скала', x0 - 1.5, cy(x0) - 1, { role: 'cmd', slot: 0 });
  const ally = add('op', 'Бык', x0 - 1.5, cy(x0) + 1.5, { role: 'breach', slot: 1 });
  const foe = (x, y, o) => add('tr', 'Террорист', x, y, Object.assign({ kind: 'rifle', w: 'ak', col: '#1c1c1f', armor: 0, hp: 70, mhp: 80, ammo: 90, a: Math.PI }, o));
  let deal = null, t = 0, run = 0, shot = 3, med = S.med;
  const startRun = () => {
    run = 1; t = 110; music(1); S.checkpoint = 1;
    for (let i = 0; i < 12; i++) { const x = 40 + i * 14; foe(x, cy(x) + (i * 5 % 7) - 3) }
    Story.api.sub('Скала', 'СНАЙПЕР! Бегом к эвакуации, за деревьями не достанет!', '#bfe8ff');
  };
  const traders = [];
  if (section) startRun(); else {
    for (const [x, y] of [[24, 19], [24.5, 21.5]]) traders.push(add('civ', 'Продавец', x, y, { col: '#5a2b20', a: Math.PI }));
    deal = { h: add('civ', 'Капитан Лафон', 23, 20, { col: '#444', w: null, armor: 0 }), t: 0, paid: 0 };
    S.obj = 'Подойдите к продавцам и нажмите T — передать деньги';
  }
  const bag = deal && deal.h;
  S.drawHud = (c, w, h) => {
    if (run) { // маркер эвакуации и стрелка к нему
      const X = (END * TS - S.cam.x) * S.z + w / 2, Y = (cy(END) * TS - S.cam.y) * S.z + h / 2, k = (Math.sin(S.time * 6) + 1) / 2;
      const on = X > 40 && X < w - 40 && Y > 40 && Y < h - 40, x = Math.max(60, Math.min(w - 60, X)), y = Math.max(90, Math.min(h - 130, Y));
      c.save(); c.shadowColor = '#3f8'; c.shadowBlur = 25; c.strokeStyle = c.fillStyle = `rgba(80,255,140,${.6 + .4 * k})`; c.lineWidth = 4;
      if (on) for (const r of [20, 36 + 14 * k]) { c.beginPath(); c.arc(X, Y, r, 0, 7); c.stroke() }
      else { c.translate(x, y); c.rotate(Math.atan2(Y - y, X - x)); c.beginPath(); c.moveTo(22, 0); c.lineTo(-10, -14); c.lineTo(-10, 14); c.fill(); c.rotate(-Math.atan2(Y - y, X - x)); c.translate(-x, -y) }
      c.font = 'bold 15px monospace'; c.textAlign = 'center'; c.fillText('ЭВАКУАЦИЯ', x, y - 30); c.restore();
    }
    if (!bag || bag.dead) return; const x = (bag.x - S.cam.x) * S.z + w / 2, y = (bag.y - S.cam.y) * S.z + h / 2; c.fillStyle = '#b59a6a'; c.beginPath(); c.arc(x, y, 8 * S.z, 0, 7); c.fill() };
  S.script = dt => {
    if (deal) {
      const h = deal.h, p = S.player;
      for (const e of traders) { e.x = e.hx || (e.hx = e.x); e.y = e.hy || (e.hy = e.y) }
      if (!h.dead) { if (!deal.paid) { h.x = 23 * TS; h.y = 20 * TS; if (Math.hypot(p.x - h.x, p.y - h.y) < 90 && keys.KeyT) deal.paid = 1 } else {
        deal.t += dt; h.x = (23 - Math.min(3, deal.t)) * TS; h.y = 20 * TS; S.obj = 'Деньги приняты. Капитан идёт к нам…';
        if (deal.t > 3) { Story.api.kill(h, null, 'shot'); for (let i = 0; i < 40; i++) S.blood.push({ x: h.x + rr(-30, 30), y: h.y + rr(-20, 20), r: rr(2, 7), t: 60 }); S.shake = 14; for (const e of traders) { e.team = 'tr'; e.kind = 'rifle'; e.w = 'ak'; e.hp = e.mhp = 70; e.ammo = 90; e.mag = 30 } deal.t = 0 } } }
      else { deal.t += dt; if (deal.t > 1.5) { deal = null; startRun() } }
      return;
    }
    if (!run) return;
    const p = S.player; if (p.dead) return;
    t -= dt; shot -= dt;
    S.obj = `К обрыву по ущелью: ${Math.max(0, (END * TS - p.x) / 20 | 0)} м · взрыв через ${Math.ceil(t)} с · у обрыва Shift + Пробел`;
    if (S.med < med) p.bleeding = 0; med = S.med;
    if (p.bleeding) p.hp -= 2 * dt;
    if (shot <= 0) { shot = 4;
      const v = !ally.dead && Math.random() < .3 ? ally : p;
      let cover = 0; for (let d = 16; d < 110; d += 8) if (Story.api.blocked(v.x - d, v.y - d * .4, 2)) cover = 1;
      S.tracers.length < 40 && S.tracers.push({ x1: v.x - 600, y1: v.y - 240, x2: cover ? v.x - 60 : v.x, y2: cover ? v.y - 24 : v.y, t: .2 });
      if (!cover) { v.hp -= 55; if (v === p) p.bleeding = 1; S.blood.push({ x: v.x, y: v.y, r: 6, t: 40 }) }
    }
    if (p.hp <= 0) Story.api.kill(p, null, 'shot');
    if (p.dead) S.fail = 'Фантом погиб.'; else if (t <= 0) S.fail = 'Не успели до взрыва.';
    else if (p.x > (END - 2) * TS && keys.Space && keys.ShiftLeft) { const a = !ally.dead; Story.active = 0; Story.ui(0); overlay(6, { ally: a }) }
  };
}
Story.missions[1] = { name: 'Обмен', map, setup };
})();
