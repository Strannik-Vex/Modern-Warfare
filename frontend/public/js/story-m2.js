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
on('keydown', e => { K[e.code] = 1; if (e.code === 'Escape') quit(); if (e.code === 'Enter' && M.ph < 5) next(M.ph < 3 ? 3 : 5) });
on('keyup', e => K[e.code] = 0);
on('mousemove', e => { mx = e.clientX; my = e.clientY }); on('mousedown', () => click = 1); on('mouseup', () => click = 0);
function quit() { M = null; cv.remove() }
function next(p) { M.ph = p; M.t = 0; if (p === 4) M.px = 0; if (p === 5) run() }
function man(x, y, a, col, bag) { g.save(); g.translate(x, y); g.rotate(a); C(0, 0, 13, col); L(4, 8, 28, 4, 5, '#111'); C(2, 0, 7, bag ? '#b59a6a' : '#1d2730'); g.restore() }
function run() {
  Object.assign(M, { x: 200, y: 0, hp: 100, bleed: 0, med: 2, left: 75, shot: 3, cd: 0, ally: { x: 160, y: 40, hp: 100 }, en: [], fx: [], trees: [] });
  for (let i = 0; i < 130; i++) M.trees.push({ x: 300 + rnd() * 3400, y: (rnd() - .5) * 800, r: 18 + rnd() * 16 });
  for (let i = 1; i <= 9; i++) M.en.push({ x: 450 + i * 330, y: (rnd() - .5) * 400, hp: 2, cd: 1 });
}
function end(win, why) { M.ph = 8; M.t = 0; M.win = win; M.why = why }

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
  else if (ph === 3) { // обмен
    forest(); R(W * .7, H / 2 - 130, 160, 120, '#5a3d24'); M.px = Math.min(W, M.px || 120);
    M.px += ((K.KeyD || 0) - (K.KeyA || 0)) * 160 * dt;
    man(M.px, H / 2, 0, '#1b2a3a'); man(M.px - 50, H / 2 + 40, 0, '#1b2a3a'); man(W * .65, H / 2, Math.PI, '#5a2b20'); man(W * .65 + 45, H / 2 + 30, Math.PI, '#333', 1);
    const near = M.px > W * .65 - 90; T(near ? 'E — передать деньги' : 'Обмен как договаривались. Подойдите (A / D)'); if (near && K.KeyE) next(4);
  } else if (ph === 4) { // капитана убивают
    forest(); const x = W * .65 - Math.min(150, t * 60), dead = t > 3, k = Math.min(1, (t - 3) * 2);
    man(W * .65 - 100, H / 2, 0, '#1b2a3a');
    if (dead) { for (let i = 0; i < 30; i++) C(x + Math.cos(i) * i * 2.5 * k, H / 2 + Math.sin(i * 3) * i * 1.5 * k, 3 + i % 5, '#900'); g.save(); g.translate(x, H / 2); g.scale(1 + k * .5, 1 - k * .35); man(0, 0, k * 1.6, '#333', 1); g.restore() } else man(x, H / 2 + 30, Math.PI, '#333', 1);
    T(dead ? 'СНАЙПЕР! Бегом к эвакуации!' : 'Деньги приняты. Капитан идёт к нам…'); if (t > 6) next(5);
  } else if (ph === 5) fight(dt);
  else if (ph === 6) { // прыжок и взрыв
    R(0, 0, W, H, '#8fb0c8'); R(0, H * .75, W * .3, H, '#3a2f22'); const x = W * .45 + t * 40, y = H * .45 - t * 25;
    R(x - 40, y - 190, 160, 45, '#48573f'); L(x, y - 150, x, y + 90, 4, '#c8b88a'); for (let i = 0; i < 7; i++) L(x, y - 110 + i * 30, x + 30, y - 110 + i * 30, 3, '#c8b88a'); man(x + 8, y, -1.57, '#1b2a3a'); if (M.ally.hp > 0) man(x + 8, y + 70, -1.57, '#24435c');
    if (t > 1) C(W * .15, H * .75, Math.min(W * .35, (t - 1) * 260), '#f80c'); if (t > 6) end(1, M.ally.hp > 0 ? 'Мы улетели вдвоём.' : 'Улетел только Фантом.');
  } else { R(0, 0, W, H, '#000'); T(M.win ? 'МИССИЯ 2 ВЫПОЛНЕНА' : 'МИССИЯ ПРОВАЛЕНА', H / 2 - 40, 32); T(M.why, H / 2 + 10); T(M.win ? 'Esc — в меню' : 'R — повторить забег · Esc — в меню', H / 2 + 60, 16); if (!M.win && K.KeyR) next(5) }
  if (M && M.ph < 5) T('Enter — пропустить', 30, 13);
}
function fight(dt) {
  const p = M, spd = (K.ShiftLeft ? 230 : 160) * dt, dx = (K.KeyD || 0) - (K.KeyA || 0), dy = (K.KeyS || 0) - (K.KeyW || 0), n = hyp(dx, dy) || 1;
  p.x = Math.max(0, Math.min(3900, p.x + dx / n * spd)); p.y = Math.max(-400, Math.min(400, p.y + dy / n * spd));
  p.left -= dt; p.shot -= dt; p.cd -= dt; p.hp -= p.bleed * dt; if (K.KeyH && p.bleed && p.med) { p.med--; p.bleed = 0; p.hp = Math.min(100, p.hp + 30) }
  const ox = W / 2 - p.x, oy = H / 2 - p.y, a = Math.atan2(my - H / 2, mx - W / 2), al = p.ally;
  if (al.hp > 0) { al.x += (p.x - 45 - al.x) * dt * 3; al.y += (p.y + 35 - al.y) * dt * 3 }
  // деревья закрывают от снайпера (он стреляет сзади-сверху)
  const cover = o => p.trees.some(t => t.x < o.x + 10 && t.x > o.x - 90 && Math.abs(t.y - (o.y - (o.x - t.x) * .5)) < t.r);
  if (p.shot <= 0) { p.shot = 3.5; const v = al.hp > 0 && rnd() < .3 ? al : p; if (!cover(v)) { v.hp -= 55; if (v === p) p.bleed = 2; p.fx.push([v.x - 600, v.y - 300, v.x, v.y, .15]) } }
  if (click && p.cd <= 0) { p.cd = .18; let best = null, bd = 520; for (const e of p.en) { const d = hyp(e.x - p.x, e.y - p.y); if (d < bd && Math.abs(Math.sin(Math.atan2(e.y - p.y, e.x - p.x) - a)) * d < 20 && Math.cos(Math.atan2(e.y - p.y, e.x - p.x) - a) > 0) { best = e; bd = d } } if (best) best.hp--; p.fx.push([p.x, p.y, p.x + Math.cos(a) * bd, p.y + Math.sin(a) * bd, .06]) }
  p.en = p.en.filter(e => e.hp > 0);
  for (const e of p.en) { const d = hyp(e.x - p.x, e.y - p.y); e.cd -= dt; if (d < 330 && e.cd <= 0) { e.cd = 1.3; if (rnd() < .5) p.hp -= 9; p.fx.push([e.x, e.y, p.x, p.y, .08]) } }
  R(0, 0, W, H, '#2c4a27'); g.save(); g.translate(ox, oy);
  R(3900, -600, 900, 1200, '#8fb0c8'); R(3870, -600, 30, 1200, '#5a4a35');
  if (al.hp > 0) man(al.x, al.y, 0, '#24435c'); man(p.x, p.y, a, '#1b2a3a'); for (const e of p.en) man(e.x, e.y, Math.atan2(p.y - e.y, p.x - e.x), '#5a2b20');
  for (const t of p.trees) C(t.x, t.y, t.r, '#173014d8');
  p.fx = p.fx.filter(f => (f[4] -= dt) > 0); for (const f of p.fx) L(f[0], f[1], f[2], f[3], 2, '#ffd76a'); g.restore();
  if (p.shot < 1) L(0, 0, W / 2, H / 2, 1, '#f006');
  T(`HP ${Math.max(0, p.hp | 0)}${p.bleed ? ' · КРОВОТЕЧЕНИЕ (H: ' + p.med + ')' : ''} · взрыв через ${Math.ceil(p.left)} с · до обрыва ${Math.max(0, (3900 - p.x) / 20 | 0)} м`, 34, 16);
  T('WASD, Shift — бег · ЛКМ — огонь · деревья укрывают от снайпера · Пробел — прыжок с разбега', H - 20, 14);
  if (p.hp <= 0) end(0, 'Фантом погиб.'); else if (p.left <= 0) end(0, 'Не успели до взрыва.'); else if (p.x > 3790 && K.Space && K.ShiftLeft && dx > 0) next(6);
}
Story.startM2 = () => { screen(); M = { ph: 0, t: 0 }; for (const k in K) K[k] = 0; click = 0; let last = performance.now(); const loop = n => { if (!M) return; play(Math.min(.05, (n - last) / 1000)); last = n; requestAnimationFrame(loop) }; requestAnimationFrame(loop) };
Story.missions[1] = { name: 'Обмен' };
})();
