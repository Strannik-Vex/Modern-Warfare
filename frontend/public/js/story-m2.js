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
function next(p) { M.ph = p; M.t = 0; M.done = {}; M.pt = []; if (p === 3) { quit(); Story.begin(1, 0, {}) } }
function end(win, why) { M.ph = 8; M.t = 0; M.win = win; M.why = why }

// --- звуки (синтез) ---
const ctx = () => { au = au || new AudioContext(); au.resume(); return au };
function noise(d, f, v, type = 'lowpass', f2 = f, at = .005) {
  const a = ctx(), n = a.currentTime, b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(), fl = a.createBiquadFilter(), g_ = a.createGain(); s.buffer = b; fl.type = type; fl.frequency.setValueAtTime(f, n); fl.frequency.exponentialRampToValueAtTime(f2, n + d);
  g_.gain.setValueAtTime(.001, n); g_.gain.exponentialRampToValueAtTime(v, n + at); g_.gain.exponentialRampToValueAtTime(.001, n + d); s.connect(fl).connect(g_).connect(a.destination); s.start();
}
function tone(f, f2, d, v, type = 'sine') { const a = ctx(), n = a.currentTime, o = a.createOscillator(), g_ = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f2, n + d); g_.gain.setValueAtTime(v, n); g_.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g_).connect(a.destination); o.start(); o.stop(n + d) }
const boom = () => { noise(2.2, 900, .7, 'lowpass', 60); tone(90, 25, 1.4, .6) };
const thud = () => { noise(.25, 400, .4, 'lowpass', 80); tone(120, 40, .2, .3) };
const once = (k, t, at, f) => { if (t >= at && !M.done[k]) { M.done[k] = 1; f() } };
const every = (k, t, dur, f) => { if (t >= (M.done[k] || 0)) { M.done[k] = t + dur; f() } };
const rotor = t => every('rot', t, .11, () => noise(.1, 240, .3, 'lowpass', 70));

// --- физика частиц: тяжесть, сопротивление, отскок ---
function spawn(n, o) { for (let i = 0; i < n; i++) { const a = o.a0 === undefined ? rnd() * TAU : o.a0 + (rnd() - .5) * o.spread, v = o.v * (.3 + rnd()); M.pt.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g || 0, drag: o.drag || .3, r: o.r * (.5 + rnd()), grow: o.grow || 0, life: o.life * (.5 + rnd()), max: o.life, col: o.col, floor: o.floor }) } }
function particles(dt) {
  M.pt = M.pt.filter(p => (p.life -= dt) > 0);
  for (const p of M.pt) { p.vy += p.g * dt; p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.grow * dt; if (p.floor && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -.45; p.vx *= .7 } g.globalAlpha = Math.min(1, p.life / p.max * 1.5); C(p.x, p.y, p.r, p.col) }
  g.globalAlpha = 1;
}
const fire = (x, y, n = 3) => { spawn(n, { x, y, v: 60, g: -90, r: 9, grow: 8, life: .5, col: '#ff8a1e' }); spawn(1, { x, y, v: 35, g: -50, r: 10, grow: 30, life: 2, col: '#2b2b2b' }) };
const blast = (x, y) => { spawn(50, { x, y, v: 420, g: 500, r: 4, life: 1.6, col: '#1b1b1b', floor: H * .95 }); spawn(60, { x, y, v: 260, drag: 2, r: 16, grow: 40, life: 1, col: '#ffa030' }); spawn(30, { x, y, v: 110, g: -40, drag: 1, r: 24, grow: 35, life: 3, col: '#333' }) };

// --- модели ---
const grad = (y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q };
const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill() };
function soldier(x, y, s, o = {}) {
  g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.scale(s * (o.flip ? -1 : 1), s); const w = o.walk || 0, u = o.col || '#2b3a46';
  for (const k of [-1, 1]) { const q = Math.sin(w) * 14 * k; L(k * 8, 0, k * 10 + q, 34, 13, u); L(k * 10 + q, 34, k * 11 + q * 1.4, 64, 11, u); R(k * 11 + q * 1.4 - 8, 60, 20, 10, '#17130f') }
  poly([[-20, -52], [20, -52], [15, 4], [-15, 4]], u); poly([[-17, -48], [17, -48], [15, -14], [-15, -14]], '#4a4a32'); for (let i = -1; i < 2; i++) R(i * 11 - 4, -28, 9, 15, '#36361f'); R(-16, -4, 32, 7, '#1c1c14');
  C(0, -68, 13, o.bag ? '#a8895a' : '#c99a72');
  if (o.bag) for (let i = -8; i < 9; i += 5) L(i, -80, i + 2, -56, 1, '#6d5433');
  else { C(0, -73, 15, '#323a30'); R(-15, -74, 30, 6, '#323a30'); R(4, -84, 10, 6, '#111'); R(2, -70, 3, 3, '#222'); R(9, -70, 3, 3, '#222') }
  L(-17, -44, -4, -20, 11, u); L(-4, -20, 22, -26, 9, u); C(22, -26, 6, '#222');
  if (o.gun !== false) { L(-2, -24, 48, -32, 6, '#111'); L(12, -26, 10, -10, 6, '#111'); R(18, -40, 14, 6, '#222') }
  if (o.blood) for (let i = 0; i < 7; i++) C(Math.sin(i * 9) * 13, -40 + i * 7, 2 + i % 3, '#8b0b0b');
  g.restore();
}
function chopper(x, y, a, s, t, dmg) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  poly([[-70, -16], [-235, -10], [-235, 4], [-70, 24]], '#3a4636'); poly([[-222, -8], [-255, -62], [-228, -60], [-200, -6]], '#323d2f');
  g.fillStyle = grad(-50, 55, '#5b6a52', '#1f271d'); g.beginPath(); g.ellipse(0, 4, 104, 48, 0, 0, TAU); g.fill();
  poly([[52, -28], [92, -8], [96, 12], [48, 8]], '#9fc4d8'); R(-42, -20, 62, 56, '#0d1110'); soldier(-20, 14, .42); soldier(8, 14, .42, { flip: true });
  for (const k of [-55, 55]) L(k, 46, k * 1.1, 68, 5, '#222'); L(-90, 70, 92, 70, 6, '#222'); R(-6, -64, 12, 20, '#222');
  g.globalAlpha = .35; g.beginPath(); g.ellipse(0, -66, 215, 9, 0, 0, TAU); g.fillStyle = '#111'; g.fill(); g.globalAlpha = 1;
  for (const k of [0, Math.PI / 2]) L(-Math.cos(t * 31 + k) * 210, -66, Math.cos(t * 31 + k) * 210, -66, 5, '#161616');
  if (!dmg) for (const k of [0, Math.PI / 2]) L(-240 - Math.cos(t * 45 + k) * 34, -38 - Math.sin(t * 45 + k) * 34, -240 + Math.cos(t * 45 + k) * 34, -38 + Math.sin(t * 45 + k) * 34, 4, '#161616');
  g.restore();
}
function humvee(x, y, t, moving) {
  const b = moving ? Math.sin(t * 19) * 2.5 + Math.sin(t * 7) * 2 : 0; g.save(); g.translate(x, y);
  poly([[-130, b], [-130, -55 + b], [-70, -60 + b], [-55, -98 + b], [40, -98 + b], [70, -58 + b], [130, -48 + b], [134, b]], grad(-98, 0, '#7b7650', '#3d3b26'));
  for (const k of [-45, 2]) R(k, -90 + b, 38, 30, '#1c2833'); R(128, -36 + b, 8, 10, '#ffe9a0');
  for (const k of [-82, 86]) { C(k, 6, 31, '#111'); C(k, 6, 13, '#555'); for (let i = 0; i < 5; i++) { const q = (moving ? t * 12 : 0) + i * TAU / 5; L(k, 6, k + Math.cos(q) * 13, 6 + Math.sin(q) * 13, 3, '#222') } }
  g.restore();
}
function land(t, speed = 0) {
  R(0, 0, W, H, grad(0, H * .7, '#3d5f86', '#d9b98c'));
  for (const [d, base, c, h] of [[.15, .66, '#51685c', 60], [.4, .73, '#32503a', 90], [1, .8, '#1d3522', 130]]) for (let i = -1; i < W / 70 + 2; i++) { const x = i * 70 - (t * speed * d) % 70, k = i + Math.floor(t * speed * d / 70), q = h * (.7 + Math.abs(Math.sin(k * 7.3)) * .5); poly([[x - 45, H * base], [x, H * base - q], [x + 45, H * base]], c); R(x - 45, H * base - 2, 92, H, c) }
}
const shake = a => g.translate((rnd() - .5) * a, (rnd() - .5) * a);
const bars = () => { R(0, 0, W, H * .08, '#000'); R(0, H * .92, W, H * .08, '#000') };

// --- сцены ---
function heli(t, dt) {
  rotor(t);
  if (t < 9) {
    const by = Math.sin(t * 5) * 4; R(0, 0, W, H, '#1d241e'); g.save(); g.beginPath(); g.rect(W * .28, H * .16, W * .44, H * .56); g.clip(); land(t, 160); g.restore();
    for (let i = 0; i < 9; i++) { R(i * W / 8, 0, 8, H * .16, '#2c352c'); C(i * W / 8, H * .13, 4, '#596356') } R(W * .28, H * .14, W * .44, 14, '#48533f'); R(0, H * .78, W, H, '#2a2f29');
    soldier(W * .17, H * .66 + by, 2.3, { col: '#24333f' }); soldier(W * .83, H * .66 + by, 2.3, { flip: true });
    if (t < 5) { const x = W * .83 - 30, y = H * .66 - 150 + by; L(x, y, x - 30, y + 3, 6, '#7a4a22'); C(x - 32, y + 3, 4, '#ff7a20'); every('sm', t, .08, () => spawn(1, { x: x - 34, y, v: 25, g: -40, r: 3, grow: 12, life: 2, col: '#bbb' })); T('Бык: «Ну, за спокойный рейс…»') }
    else { once('toss', t, 5, () => { M.cig = { x: W * .83 - 60, y: H * .66 - 150, vx: -330, vy: -210, a: 0 }; noise(.4, 900, .1, 'bandpass') });
      const c = M.cig; c.vy += 420 * dt; c.vx -= 90 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += 11 * dt; g.save(); g.translate(c.x, c.y); g.rotate(c.a); R(-16, -3, 32, 6, '#7a4a22'); C(16, 0, 4, '#ff7a20'); g.restore(); every('sp', t, .05, () => spawn(1, { x: c.x, y: c.y, v: 40, g: 200, r: 2, life: .5, col: '#ffb040' })); T('…сигара улетает вниз') }
  } else {
    once('clr', t, 9, () => M.pt = []); const hit = t >= 12, q = Math.max(0, t - 12), hx = W * .52 + q * q * 25, hy = H * .38 + Math.sin(t * 2) * 8 + q * q * 22, a = q * q * .9;
    g.save(); if (hit) shake(Math.max(3, 30 - q * 20)); land(t, 120);
    once('launch', t, 10.2, () => noise(1.8, 300, .5, 'bandpass', 2500, .2));
    if (t > 10.2 && !hit) { const k = (t - 10.2) / 1.8, x = W * .08 + (hx - 190 - W * .08) * k, y = H * .9 + (hy - H * .9) * k - Math.sin(k * Math.PI) * 60; L(x, y, x - 22, y + 14, 7, '#556'); every('tr', t, .02, () => spawn(2, { x: x - 24, y: y + 15, v: 20, g: -15, r: 6, grow: 18, life: 2.2, col: '#d5d5d5' })); fire(x - 26, y + 17, 1) }
    once('hit', t, 12, () => { boom(); blast(hx - 200, hy - 8) });
    chopper(hx, hy, a, 1, t, hit); if (hit) { every('fl', t, .03, () => fire(hx - Math.cos(a) * 200, hy - Math.sin(a) * 200, 4)); every('al', t, .4, () => tone(880, 660, .3, .08, 'square')) }
    particles(dt); g.restore(); if (t < 12.2 && hit) R(0, 0, W, H, `rgba(255,230,180,${(12.2 - t) * 5})`); T(hit ? 'Хвост подбит! Теряем управление!' : t > 10.2 ? 'Пилот: «РПГ!»' : 'Заходим на точку.'); return;
  }
  particles(dt);
}
function crash(t, dt) {
  if (t < 4) {
    rotor(t * 1.6); every('al', t, .35, () => tone(900, 650, .28, .1, 'square'));
    once('obj', t, 0, () => M.obj = [...Array(12)].map((_, i) => ({ x: W * rnd(), y: H * rnd() * .6, vx: 0, vy: 0, a: 0, k: i % 3 })));
    const roll = Math.sin(t * 2.2) * (.25 + t * .22), gx = Math.sin(roll) * 1800 + Math.cos(t * 6) * 500, gy = Math.cos(roll) * 1200;
    g.save(); g.translate(W / 2, H / 2); g.rotate(roll); g.translate(-W / 2, -H / 2); shake(10 + t * 8); R(-W, -H, W * 3, H * 3, '#222a23'); g.save(); g.beginPath(); g.rect(W * .2, H * .2, W * .6, H * .45); g.clip(); land(t * 4, 500); g.restore();
    for (let i = 0; i <= 6; i++) R(W * .2 + i * W * .1 - 6, H * .18, 12, H * .5, '#313a30'); R(-W, H * .8, W * 3, H, '#171c18'); soldier(W * .8 + Math.sin(t * 6) * 40, H * .7, 2, { rot: roll * -1.5, gun: false });
    for (const o of M.obj) { o.vx += gx * dt; o.vy += gy * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.vx * dt * .02;
      if (o.x < 30 || o.x > W - 30) { o.x = Math.max(30, Math.min(W - 30, o.x)); if (Math.abs(o.vx) > 200) thud(); o.vx *= -.5 } if (o.y < 30 || o.y > H - 40) { o.y = Math.max(30, Math.min(H - 40, o.y)); o.vy *= -.5 }
      g.save(); g.translate(o.x, o.y); g.rotate(o.a); if (o.k === 0) { R(-30, -20, 60, 40, '#56603a'); R(-30, -4, 60, 7, '#333') } else if (o.k === 1) { C(0, 0, 22, '#323a30'); R(-22, 0, 44, 6, '#222') } else { L(-45, 0, 45, 0, 9, '#111'); L(5, 0, 0, 24, 8, '#111') } g.restore() }
    g.restore(); hand(W * .2 + Math.sin(t * 9) * 80, H * .86 + Math.cos(t * 7) * 60); hand(W * .8 + Math.cos(t * 8) * 80, H * .9 + Math.sin(t * 11) * 60); T('Держись!!!');
  } else if (t < 6) { once('imp', t, 4, () => { boom(); thud(); tone(3200, 3000, 3.5, .05) }); R(0, 0, W, H, t < 4.15 ? '#fff' : '#000') }
  else {
    every('hb', t, .95, () => { tone(55, 35, .18, .5); setTimeout(() => tone(50, 32, .16, .35), 210) }); every('fs', t, .3, () => { fire(W * .76, H * .5, 2); if (rnd() < .4) noise(.08, 2500, .08, 'highpass') });
    g.filter = `blur(${Math.max(2, 12 - (t - 6))}px)`; g.save(); g.translate(Math.sin(t * .9) * 14, Math.sin(t * 1.3) * 8); land(0); R(-20, H * .62, W + 40, H, '#2c3524'); chopper(W * .76, H * .56, .5, 1.1, 0, true); particles(dt);
    if (t > 10.5) { const k = Math.min(1, (t - 10.5) / 2.3); soldier(W * (.1 + .4 * k), H * (.6 + .12 * k), 1 + k * 2.4, { walk: k < 1 ? t * 11 : 0, blood: true }); if (k < 1) every('st', t, .28, thud) }
    g.restore(); g.filter = 'none'; const up = Math.min(1, Math.max(0, (t - 8) / 1.8)), tr = Math.sin(t * 23) * 4; hand(W * .28 + tr, H * (1.45 - up * .62), 1); hand(W * .72 - tr, H * (1.47 - up * .62), 1);
    const open = Math.max(0, Math.min(1, (t - 6) / 2.6) - (t > 7 && t < 7.4 ? .3 : 0)); R(0, 0, W, H / 2 * (1 - open), '#000'); R(0, H - H / 2 * (1 - open), W, H / 2, '#000');
    if (t > 12.4) T('Бык: «Фантом! Вставай! Они уводят капитана!»');
  }
}
function drive(t, dt) {
  const k = Math.min(1, t / 5.5), moving = k < 1, x = -200 + (W * .45 + 200) * (1 - (1 - k) * (1 - k));
  every('en', t, .09, () => tone(moving ? 70 + rnd() * 8 : 48, 55, .1, .12, 'sawtooth')); once('br', t, 4.6, () => noise(.9, 1800, .12, 'bandpass', 500));
  land(t); R(0, H * .8, W, H, '#4a3c29');
  const hx = W * .72; R(hx, H * .8 - 150, 190, 150, '#5a3d24'); for (let y = 12; y < 150; y += 16) R(hx, H * .8 - y, 190, 3, '#39250f'); poly([[hx - 22, H * .8 - 148], [hx + 95, H * .8 - 225], [hx + 212, H * .8 - 148]], '#2e2018'); R(hx + 75, H * .8 - 80, 42, 80, '#20140a'); R(hx + 135, H * .8 - 105, 34, 30, '#ffcf6a');
  every('ch', t, .2, () => spawn(1, { x: hx + 150, y: H * .8 - 215, v: 15, g: -25, r: 7, grow: 12, life: 3, col: '#aaa' }));
  if (moving) every('du', t, .04, () => spawn(2, { x: x - 110, y: H * .8 + 20, v: 90, a0: -2.8, spread: .8, g: -10, drag: 1.2, r: 8, grow: 25, life: 1.2, col: '#8d7a5c' }));
  particles(dt); humvee(x, H * .8, t, moving);
  if (t > 6) { const q = Math.min(1, (t - 6) / 2); soldier(x + 40 + q * 140, H * .8 - 40, 1, { walk: q < 1 ? t * 9 : 0 }); soldier(x - 20 + q * 90, H * .8 - 30, 1, { walk: q < 1 ? t * 9 + 2 : 0 }) }
  T(moving ? 'Леса Франции. Деньги в кейсе.' : 'Избушка лесника. Работаем спокойно.');
}
function escape(t, dt) {
  once('snd', t, 0, () => { M.pt = []; const x = W * .45; M.rope = [...Array(12)].map((_, i) => ({ x: x, y: H * .3 + i * 26, px: x, py: H * .3 + i * 26 })) });
  rotor(t); const hx = W * .45 + t * t * 9, hy = H * .24 - t * 14, r = M.rope;
  g.save(); if (t > 1.2) shake(Math.max(0, 26 - (t - 1.2) * 9)); land(t * .3, 60); poly([[0, H * .62], [W * .3, H * .62], [W * .25, H], [0, H]], '#3a2f22');
  r[0].x = hx - 20; r[0].y = hy + 45; for (let i = 1; i < r.length; i++) { const p = r[i], vx = (p.x - p.px) * .99, vy = (p.y - p.py) * .99; p.px = p.x; p.py = p.y; p.x += vx - 60 * dt * dt; p.y += vy + (i > 6 ? 1400 : 700) * dt * dt }
  for (let n = 0; n < 8; n++) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1, e = (d - 26) / d; b.x -= dx * e; b.y -= dy * e }
  for (let i = 1; i < r.length; i++) { for (const o of [-13, 13]) L(r[i - 1].x + o, r[i - 1].y, r[i].x + o, r[i].y, 3, '#c8b88a'); L(r[i].x - 13, r[i].y, r[i].x + 13, r[i].y, 4, '#c8b88a') }
  once('b1', t, 1.2, () => { boom(); blast(W * .14, H * .6) }); once('b2', t, 1.9, () => { boom(); blast(W * .25, H * .66) });
  if (t < 1.2) { soldier(W * .2, H * .62 - 70, 1); soldier(W * .1, H * .62 - 70, 1) }
  chopper(hx, hy, -.08, .9, t); soldier(r[9].x, r[9].y + 30, 1, { gun: false }); if (M.ally) soldier(r[11].x, r[11].y + 55, 1, { gun: false, col: '#3a4a2e' });
  particles(dt); g.restore(); T(t < 1.2 ? 'Прыгай!' : 'Уходим! Набираем высоту!');
}
function play(dt) {
  M.t += dt; const t = M.t, ph = M.ph; g.clearRect(0, 0, W, H);
  if (ph === 0) { heli(t, dt); if (t > 16) next(1) }
  else if (ph === 1) { crash(t, dt); if (t > 15) next(2) }
  else if (ph === 2) { drive(t, dt); if (t > 9) next(3) }
  else if (ph === 6) { escape(t, dt); if (t > 7) end(1, M.ally ? 'Мы улетели вдвоём.' : 'Улетел только Фантом.') }
  else { R(0, 0, W, H, '#000'); T(M.win ? 'МИССИЯ 2 ВЫПОЛНЕНА' : 'МИССИЯ ПРОВАЛЕНА', H / 2 - 40, 32); T(M.why, H / 2 + 10); T('Esc — в меню', H / 2 + 60, 16) }
  if (M && M.ph < 8) bars(); if (M && M.ph < 3) T('Enter — пропустить', 30, 13);
}
const overlay = (ph, extra) => { screen(); M = Object.assign({ ph, t: 0, done: {}, pt: [] }, extra); for (const k in K) K[k] = 0; click = 0; let last = performance.now(); const loop = n => { if (!M) return; play(Math.min(.05, (n - last) / 1000)); last = n; requestAnimationFrame(loop) }; requestAnimationFrame(loop) };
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
