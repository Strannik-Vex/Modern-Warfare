// Кровь и ранения для роликов: брызги от попадания, раны на теле (с подтёками и синяками), лужи, следы на земле.
(() => {
'use strict';
const lvl = () => window.PREF ? [0, .5, 1, 1.6][PREF.blood] ?? 1 : 1;
const rnd = Math.random, R = (a, b) => a + rnd() * (b - a), COL = ['#4d0505', '#6e0909', '#8c0e0e', '#a81414', '#c01c1c'];
function scene(o = {}) {
  const k = o.k || 1, px = !!o.pixel, sc = {
    t: 0, k, px, ground: o.ground ?? null, flat: o.flat || .3, parts: [], decals: [], W: {},
    // брызги: x,y — точка попадания, ang — направление, pw — сила, n — число капель
    spray(x, y, ang, pw = 1, n = 40, spread = .9) {
      n = Math.round(n * lvl()); if (!n) return;
      for (let i = 0; i < n; i++) { const a = ang + R(-spread, spread), v = R(90, 520) * pw * (rnd() < .2 ? 1.6 : 1) * k; sc.parts.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - R(0, 120) * pw * k, r: Math.max(px ? 1 : .8, R(1, 3.6) * (.7 + pw * .4) * (px ? 1 : k)), life: R(.7, 1.8), c: COL[(rnd() * COL.length) | 0] }) }
      if (!px) for (let i = 0; i < 5; i++) { const a = ang + R(-.5, .5); sc.parts.push({ mist: 1, x, y, vx: Math.cos(a) * R(20, 90) * k, vy: Math.sin(a) * R(20, 90) * k, r: R(6, 14) * pw * k, life: .5, l0: .5 }) }
    },
    // рана на фигуре: key — имя фигуры, (lx,ly) — локальные координаты, r — размер
    wound(key, lx, ly, r = 4) { if (!lvl()) return sc.W[key] || []; (sc.W[key] || (sc.W[key] = [])).push({ x: lx, y: ly, r, t: sc.t, len: R(10, 26) }); return sc.W[key] },
    pool(x, y, max) { if (!lvl()) return; max *= Math.min(1.3, .5 + lvl() * .5); sc.decals.push({ x, y, r: 0, max, pool: 1, a: R(-.2, .2) }) },
    update(dt) {
      sc.t += dt; const g = 1100 * k;
      for (let i = sc.parts.length - 1; i >= 0; i--) { const p = sc.parts[i]; p.life -= dt;
        if (p.mist) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 24 * k } else { p.px = p.x; p.py = p.y; p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (sc.ground != null && p.y >= sc.ground && p.vy > 0) { sc.decals.push({ x: p.x, y: sc.ground + R(-2, 2) * k, r: p.r * R(1.2, 2.4), splat: 1, a: R(0, 6) }); if (sc.decals.length > 260) sc.decals.shift(); p.life = 0 } }
        if (p.life <= 0) sc.parts.splice(i, 1) }
      for (const d of sc.decals) if (d.pool && d.r < d.max) d.r = Math.min(d.max, d.r + dt * d.max * .35);
    },
    draw(c) {
      for (const d of sc.decals) { if (px) { c.fillStyle = d.pool ? '#5a0a0a' : '#7a1010'; const w = Math.max(1, d.r | 0); c.fillRect((d.x - w) | 0, d.y | 0, w * 2, Math.max(1, (w * sc.flat * 1.6) | 0)); if (d.pool && d.r > 3) { c.fillStyle = '#8a1818'; c.fillRect((d.x - w * .4) | 0, d.y | 0, Math.max(1, (w * .5) | 0), 1) } continue }
        c.save(); c.translate(d.x, d.y); c.rotate(d.a * (d.pool ? .3 : 1)); c.scale(1, sc.flat); c.fillStyle = d.pool ? 'rgba(70,6,6,.92)' : 'rgba(110,10,10,.85)'; c.beginPath(); c.arc(0, 0, d.r, 0, 7); if (d.pool) { c.arc(d.r * .6, d.r * .2, d.r * .55, 0, 7); c.arc(-d.r * .7, -d.r * .1, d.r * .45, 0, 7) } c.fill();
        if (d.pool && d.r > 6) { c.fillStyle = 'rgba(190,40,40,.28)'; c.beginPath(); c.arc(-d.r * .25, -d.r * .2, d.r * .35, 0, 7); c.fill() } c.restore() }
      for (const p of sc.parts) { const a = Math.max(0, Math.min(1, p.life * 2));
        if (p.mist) { if (px) continue; const r = p.r, g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, `rgba(160,14,14,${.34 * p.life / p.l0})`); g.addColorStop(1, 'rgba(160,14,14,0)'); c.fillStyle = g; c.fillRect(p.x - r, p.y - r, r * 2, r * 2); continue }
        c.globalAlpha = a; if (px) { c.fillStyle = p.c; c.fillRect(p.x | 0, p.y | 0, Math.max(1, p.r | 0), Math.max(1, p.r | 0)) } else { c.strokeStyle = p.c; c.lineWidth = p.r * .9; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.x, p.y); c.stroke(); c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * .75, 0, 7); c.fill() } c.globalAlpha = 1 }
    }
  };
  return sc;
}
// рисует раны в локальных координатах фигуры (вызывать внутри её transform)
function drawWounds(c, list, now, pixel) {
  if (!list) return;
  for (const w of list) { const age = Math.max(0, now - w.t), r = w.r;
    if (pixel) { c.fillStyle = '#3a0505'; c.fillRect((w.x - r * .5) | 0, (w.y - r * .5) | 0, Math.max(1, r | 0), Math.max(1, r | 0)); c.fillStyle = '#a01414'; c.fillRect((w.x - r) | 0, (w.y + r * .5) | 0, 1, Math.min(w.len * .2, age * 3) | 0 || 1); continue }
    const bg = c.createRadialGradient(w.x, w.y, r * .6, w.x, w.y, r * 2.6); bg.addColorStop(0, 'rgba(90,20,60,.4)'); bg.addColorStop(1, 'rgba(90,20,60,0)'); c.fillStyle = bg; c.beginPath(); c.arc(w.x, w.y, r * 2.6, 0, 7); c.fill();
    const grow = Math.min(1, age * 1.5 + .35); c.fillStyle = '#6e0a0a'; c.beginPath(); c.arc(w.x, w.y, r * 1.5 * grow, 0, 7); c.arc(w.x + r * .9, w.y + r * .5, r * .9 * grow, 0, 7); c.arc(w.x - r * .7, w.y + r * .8, r * .8 * grow, 0, 7); c.fill();
    const L = Math.min(w.len, age * 14); if (L > 1) { c.strokeStyle = '#8c0e0e'; c.lineWidth = r * .55; c.lineCap = 'round'; c.beginPath(); c.moveTo(w.x + r * .2, w.y + r); c.lineTo(w.x + r * .2, w.y + r + L); c.stroke(); c.fillStyle = '#a81414'; c.beginPath(); c.arc(w.x + r * .2, w.y + r + L, r * .5, 0, 7); c.fill() }
    c.fillStyle = '#240303'; c.beginPath(); c.arc(w.x, w.y, r * .6, 0, 7); c.fill(); c.fillStyle = 'rgba(255,200,200,.25)'; c.beginPath(); c.arc(w.x - r * .35, w.y - r * .4, r * .25, 0, 7); c.fill() }
}
// ссадины/кровь на избитом бойце (локальные координаты soldier())
const BAT = [{ x: -4, y: -77, r: 2.6, t: -9, len: 16 }, { x: 6, y: -65, r: 2, t: -9, len: 10 }, { x: -18, y: -48, r: 4.5, t: -9, len: 24 }, { x: 8, y: -30, r: 4, t: -9, len: 20 }, { x: -23, y: -30, r: 3, t: -9, len: 12 }];
window.Gore = { scene, drawWounds, BAT, lvl };
})();
