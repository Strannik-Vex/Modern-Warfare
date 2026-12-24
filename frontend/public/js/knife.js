// Нож во всех режимах: V — быстрый удар, V V — добивание от первого лица (бой на паузе)
(() => {
'use strict';
const TAU = Math.PI * 2, rnd = Math.random, hyp = Math.hypot, rr = (a, b) => a + rnd() * (b - a);
let cv, g, W, H, fin = null, slash = 0, wait = 0, target = null, drops = [], splats = [], last = 0, running = 0, prev = -1;
const K = window.Knife = { get busy() { return !!fin } };
const C = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() };
const L = (x, y, a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke() };
const poly = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.fill() };
let au;
function snd(d, f, v) { au = au || new AudioContext(); au.resume(); const b = au.createBuffer(1, au.sampleRate * d, au.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (rnd() * 2 - 1) * (1 - i / ch.length) ** 2; const s = au.createBufferSource(), fl = au.createBiquadFilter(), k = au.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = .8; k.gain.value = v; s.connect(fl).connect(k).connect(au.destination); s.start() }

function victim() {
  const story = window.Story && Story.active, S = story && Story.get();
  if (story) { if (!S || S.menuOpen || S.player.dead) return null }
  else if (typeof st === 'undefined' || st !== 'play' || pan || !P || P.dead || P.veh) return null;
  const p = story ? S.player : P, list = story ? S.ents.filter(e => e.team === 'tr' && !e.dead && !e.hidden && !(e.disg && !e.revealed)) : A.filter(e => e.t === 'e' && e.st !== 'd' && !e.veh);
  const e = list.filter(e => hyp(p.x - e.x, p.y - e.y) < 60).sort((a, b) => hyp(p.x - a.x, p.y - a.y) - hyp(p.x - b.x, p.y - b.y))[0];
  return { p, e, hit: d => { if (!e) return; if (story) Story.api.hurt(e, d, p, 'knife'); else hurt(e, d, p) } };
}
function burst(x, y, n, dir, v = 600) { for (let i = 0; i < n; i++) { const a = dir + rr(-.7, .7), s = v * rr(.15, 1); drops.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rr(2, 9), t: rr(.5, 1.3) }) } }
const wet = n => { for (let i = 0; i < n; i++) splats.push({ x: rnd() * W, y: rnd() * H * .7, r: rr(5, 28), len: 0, max: rr(30, 180), a: 1 }) };
function blood(dt) {
  drops = drops.filter(d => (d.t -= dt) > 0);
  for (const d of drops) { d.vy += 1400 * dt; d.x += d.vx * dt; d.y += d.vy * dt; L(d.x, d.y, d.x - d.vx * .02, d.y - d.vy * .02, d.r, '#9a0707') }
  for (const s of splats) { s.len = Math.min(s.max, s.len + 60 * dt); g.globalAlpha = s.a * .85; C(s.x, s.y, s.r, '#6e0505'); L(s.x, s.y, s.x, s.y + s.len, s.r * .35, '#6e0505'); C(s.x, s.y + s.len, s.r * .28, '#6e0505') }
  g.globalAlpha = 1;
}
function enemy(x, y, s, tilt) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
  poly([[-170, 420], [-150, 110], [-60, 60], [60, 60], [150, 110], [170, 420]], '#1d1f22'); poly([[-95, 120], [95, 120], [85, 320], [-85, 320]], '#34352a'); for (const k of [-70, -15, 40]) poly([[k, 210], [k + 34, 210], [k + 34, 280], [k, 280]], '#25261d');
  L(0, 30, 0, 80, 66, '#b98a64'); C(0, -30, 74, '#141416'); g.fillStyle = '#c99a72'; g.beginPath(); g.ellipse(0, -36, 52, 19, 0, 0, TAU); g.fill();
  for (const k of [-22, 22]) { C(k, -37, 10, '#eee'); C(k, -36, 4.5, '#2a1a10') } L(-42, -54, -10, -47, 7, '#111'); L(42, -54, 10, -47, 7, '#111');
  g.restore();
}
function knifeHand(x, y, a) {
  g.save(); g.translate(x, y); g.rotate(a);
  L(-90, 30, -520, 320, 150, '#26313b'); poly([[20, -22], [250, -26], [330, -4], [240, 18], [20, 16]], '#cdd5db'); L(40, -8, 270, -12, 5, '#8d979f'); if (fin && fin.hit) poly([[150, -25], [250, -26], [330, -4], [240, 18], [180, 16]], '#8a0606cc');
  L(-60, 0, 10, 0, 44, '#17130f'); L(14, -40, 14, 36, 16, '#333'); C(-35, 8, 56, '#2f2f27'); for (let i = 0; i < 4; i++) C(-62 + i * 28, -28, 19, '#3b3b31');
  g.restore();
}
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) };
// вариации добивания: путь клинка [t, x, y, угол] в долях экрана, моменты ударов, наклон врага
const F = [
  { name: 'ПЕРЕРЕЗАНО ГОРЛО', path: [[0, 1.1, .8, 3.4], [.55, .72, .5, 3.14], [.9, .28, .52, 2.9], [1.8, .2, .9, 2.6]], hits: [.72], dir: 0 },
  { name: 'ТРИ УДАРА В СЕРДЦЕ', path: [[0, .95, .95, 3.9], [.35, .62, .78, 3.9], [.5, .8, .9, 3.9], [.7, .6, .76, 3.9], [.85, .82, .92, 3.9], [1.1, .58, .74, 4], [1.8, .9, 1.1, 3.9]], hits: [.35, .7, 1.1], dir: -.8 },
  { name: 'УДАР СВЕРХУ', path: [[0, .7, .9, 4.6], [.6, .56, .05, 1.8], [.8, .52, .42, 1.8], [1.4, .53, .46, 1.9], [1.8, .7, .1, 1.6]], hits: [.8], dir: -1.6 },
  { name: 'БОКОВОЙ В ШЕЮ', path: [[0, -.1, .7, -.6], [.55, .2, .46, 0], [.72, .42, .52, 0], [1.3, .45, .54, .15], [1.8, .05, .8, -.3]], hits: [.72, 1.3], dir: 3.14 }
];
let GK = null;
function draw(dt) {
  if (!GK) GK = Gore.scene({ k: H / 720, flat: 1 }); GK.update(dt);
  if (fin) {
    const f = fin.f, t = fin.t += dt, p = f.path; let i = 0; while (i < p.length - 2 && t > p[i + 1][0]) i++;
    const a = p[i], b = p[i + 1], k = ease((t - a[0]) / (b[0] - a[0])), m = j => a[j] + (b[j] - a[j]) * k;
    const n = f.hits.filter(h => t >= h).length, dead = ease((t - f.hits[f.hits.length - 1] - .25) / .7), sh = Math.max(0, fin.sh -= dt * 90);
    g.save(); g.translate(rr(-sh, sh), rr(-sh, sh));
    g.fillStyle = 'rgba(8,10,14,.93)'; g.fillRect(-60, -60, W + 120, H + 120);
    const s = H / 720; enemy(W * .5 + (f.dir ? Math.cos(f.dir) : 1) * n * 14, H * .46 + dead * H * .8, s * (1.25 + ease(t / .4) * .15), dead * (f.dir > 1 ? -.8 : .8) + n * .06);
    if (n > fin.hit) { fin.hit = n; fin.sh = 34; snd(.18, 500, 1.4); snd(.5, 1400, .7); burst(W * (f === F[1] ? .5 : .52), H * (f === F[1] ? .68 : f === F[2] ? .42 : .52), 110, f.dir - .5, 800 * s); wet(7); const hx = W * (f === F[1] ? .5 : .52), hy = H * (f === F[1] ? .68 : f === F[2] ? .42 : .52); GK.spray(hx, hy, f.dir - .5, 1.5, 46, 1); GK.spray(hx, hy, -Math.PI / 2, .9, 16, 1.2) }
    blood(dt); GK.draw(g); g.save(); g.translate(m(1) * W, m(2) * H); g.scale(s, s); knifeHand(0, 0, m(3)); g.restore(); g.restore();
    g.fillStyle = `rgba(150,0,0,${Math.min(.35, n * .12)})`; g.fillRect(0, 0, W, H);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H * .08); g.fillRect(0, H * .92, W, H * .08);
    if (dead > .3) { g.fillStyle = '#e8d9d9'; g.font = 'bold 26px monospace'; g.textAlign = 'center'; g.fillText(f.name, W / 2, H * .86) }
    if (t > 2.2) { fin = null; splats.forEach(s => s.a = .7) }
  } else {
    if (slash > 0) { slash -= dt; const k = 1 - slash / .32, x = W * (1.05 - k * .85), y = H * (.55 + k * .35); g.strokeStyle = `rgba(255,255,255,${.5 * (1 - k)})`; g.lineWidth = 14; g.beginPath(); g.arc(W * .5, H * 1.25, H * .72, -.5, -.5 - k * 2, true); g.stroke(); knifeHand(x, y, 3.3 - k * .8) }
    blood(dt); GK.draw(g); splats.forEach(s => s.a -= dt * .5); splats = splats.filter(s => s.a > 0);
  }
}
function loop(n) {
  const dt = Math.min(.05, (n - last) / 1000); last = n; g.clearRect(0, 0, W, H); draw(dt);
  if (fin || slash > 0 || drops.length || splats.length || (GK && GK.parts.length)) requestAnimationFrame(loop); else { running = 0; cv.remove() }
}
function show() {
  if (!cv) { cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;z-index:45;width:100%;height:100%;pointer-events:none'; g = cv.getContext('2d') }
  if (!running) { document.body.appendChild(cv); W = cv.width = innerWidth; H = cv.height = innerHeight; running = 1; last = performance.now(); requestAnimationFrame(loop) }
}
function quick() { wait = 0; const v = victim(); if (!v) return; show(); slash = .32; snd(.2, 3000, .5); v.hit(55); if (v.e) { snd(.25, 600, 1); burst(W / 2, H / 2, 40, 2.6); wet(3) } }
function finisher() {
  clearTimeout(wait); wait = 0; const v = victim(); if (!v) return; if (!v.e) return quick();
  let i; do i = rnd() * F.length | 0; while (i === prev); prev = i;
  v.hit(1e4); show(); drops = []; splats = []; fin = { f: F[i], t: 0, hit: 0, sh: 0 };
}
addEventListener('keydown', ev => {
  if (ev.code !== 'KeyV' || ev.repeat || fin || /INPUT|TEXTAREA/.test(ev.target.tagName) || !victim()) return;
  ev.stopImmediatePropagation();
  if (wait) finisher(); else wait = setTimeout(quick, 260);
}, true);
const frame = window.Story && Story.frame;
if (frame) Story.frame = t => { if (fin) { Story.last = t; return } return frame(t) };
})();
