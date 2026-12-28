// Разрушаемые деревья, техника и земля
(() => {
'use strict';
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a), K = Dmg.kit, pits = new Map();
let logs = [], last = [];
function treeVox(o) {
  if (!o.vox) { const r0 = o.r0 = Math.max(o.r, 10), D = o.w = o.h = r0 * 2.8, v = o.vox = K.makeVox(D, D, 6, 'leaf', (x, y) => Math.hypot(x - D / 2, y - D / 2) < D / 2 - rnd() * 5, null), g = v.cv.getContext('2d');
    for (let j = 0; j < v.ny; j++) for (let i = 0; i < v.nx; i++) if (Math.hypot((i + .5) * 6 - D / 2, (j + .5) * 6 - D / 2) < 8) { v.hp[j * v.nx + i] = 40; g.fillStyle = (i + j) % 2 ? '#5b3d22' : '#4a311b'; g.fillRect(i * 6, j * 6, 5, 5) } }
  return o.vox;
}
function checkTree(o, fx, fy) { // ствол перебит — дерево падает
  if (o.fallen || K.solid(o, o.vox, o.x, o.y, 4)) return;
  o.fallen = 1; o.r = .1; o.vox.left = 0; const a = Math.atan2(o.y - fy, o.x - fx);
  logs.push({ x: o.x, y: o.y, a, len: o.r0 * 4, k: 0, v: 0 }); K.debris(o.x, o.y, 30, '#3f6a2a', 150, a); if (logs.length > 60) logs.shift();
}
const trees = (x, y, r, f) => ncs(x, y, r, c => { for (const o of c.o) if (o.t === 't' && !o.fallen) f(o) });
// --- земля: пиксельные воронки прямо в кэше местности ---
function paint(x, c, p) { for (let dy = -p.r; dy <= p.r; dy += p.s) for (let dx = -p.r; dx <= p.r; dx += p.s) { const d = Math.hypot(dx, dy) / p.r, n = Math.abs(Math.sin((p.x + dx) * 12.9 + (p.y + dy) * 78.2) * 43758) % 1; if (d > .75 + n * .3) continue; x.fillStyle = d < .4 ? (n < .5 ? '#1c140e' : '#2a1d12') : n < .5 ? '#4a3420' : '#5d442a'; x.fillRect(p.x + dx - c.cx * CS, p.y + dy - c.cy * CS, p.s, p.s) } }
function pit(x, y, r, s) {
  const p = { x: Math.round(x), y: Math.round(y), r, s };
  for (let cx = (x - r) / CS | 0; cx <= (x + r) / CS | 0; cx++) for (let cy = (y - r) / CS | 0; cy <= (y + r) / CS | 0; cy++) { const c = chunk(cx, cy), k = cx + ',' + cy, list = pits.get(k) || pits.set(k, []).get(k); list.push(p); if (list.length > 250) list.shift(); if (c.cv) paint(c.cv.getContext('2d'), c, p) }
}
const dc = drawChunk; window.drawChunk = c => { dc(c); for (const p of pits.get(c.cx + ',' + c.cy) || []) paint(c.cv.getContext('2d'), c, p) };
// --- техника: отлетающая обшивка, пробоины, отброс взрывом ---
const colV = v => v.k === 'tank' ? '#5f6b45' : v.team === 'e' ? '#6b5a44' : '#7a7f58';
function scar(v, n, fx, fy) {
  v.scars = v.scars || []; const a = Math.atan2(fy - v.y, fx - v.x) - v.a;
  for (let i = 0; i < n; i++) v.scars.push({ x: Math.cos(a) * 26 + rr(-16, 16), y: Math.sin(a) * 12 + rr(-10, 10), s: rr(3, 6) });
  if (v.scars.length > 45) v.scars.splice(0, v.scars.length - 45); K.debris(v.x, v.y, n, colV(v), 130, a + v.a);
}
window.World = {
  bullet(b) { let hit = false; trees(b.x, b.y, 40, o => { if (!hit && K.solid(o, treeVox(o), b.x, b.y, 2)) { K.carve(o, o.vox, b.x, b.y, 4 + b.d * .25, b.d); checkTree(o, b.x - b.vx, b.y - b.vy); hit = true } });
    if (hit) { b.spent = 1; b.l = 0 } },
  blast(x, y, r, d) {
    pit(x, y, Math.min(60, 10 + r * .35), 4); K.debris(x, y, 30, '#5d442a', 240);
    trees(x, y, r + 80, o => { if (Math.hypot(o.x - x, o.y - y) < r + o.r) { K.carve(o, treeVox(o), x, y, r, d); checkTree(o, x, y) } });
    for (const v of V) { if (v.k === 'fpv') continue; const l = Math.hypot(v.x - x, v.y - y); if (l > r + 40) continue; const f = (1 - l / (r + 40)) * d * (v.k === 'tank' ? .7 : 2.2), a = Math.atan2(v.y - y, v.x - x); v.kx = (v.kx || 0) + Math.cos(a) * f; v.ky = (v.ky || 0) + Math.sin(a) * f; scar(v, 10, x, y) }
  },
  draw(g, sx, sy, Z, seen) {
    for (const l of logs) { if (!seen(l.x, l.y)) continue; const len = l.len * Math.sin(l.k * Math.PI / 2), ex = l.x + Math.cos(l.a) * len, ey = l.y + Math.sin(l.a) * len; g.lineCap = 'round'; for (const [w, c] of [[11, '#3b2716'], [6, '#6a4a2a']]) { g.lineWidth = w * Z; g.strokeStyle = c; g.beginPath(); g.moveTo(sx(l.x), sy(l.y)); g.lineTo(sx(ex), sy(ey)); g.stroke() } if (l.k >= 1) { g.fillStyle = '#35592466'; g.beginPath(); g.arc(sx(ex), sy(ey), 18 * Z, 0, 7); g.fill() } }
    for (const v of V) { if (!v.scars || !seen(v.x, v.y)) continue; g.save(); g.translate(sx(v.x), sy(v.y)); g.rotate(v.a); g.fillStyle = '#14110d'; for (const s of v.scars) g.fillRect(s.x * Z, s.y * Z, s.s * Z, s.s * Z); g.restore() }
    trees(cam.x, cam.y, innerWidth / Z / 2 + 150, o => { if (!seen(o.x, o.y)) return; const v = treeVox(o); g.globalAlpha = Math.hypot(P.x - o.x, P.y - o.y) < o.w / 2 ? .55 : .96; g.drawImage(v.cv, sx(o.x - o.w / 2), sy(o.y - o.h / 2), v.cv.width * Z, v.cv.height * Z); g.globalAlpha = 1 });
  },
  update(dt) {
    for (const l of logs) if (l.k < 1) { l.v += dt * 3; l.k = Math.min(1, l.k + l.v * dt); if (l.k === 1) { const ex = l.x + Math.cos(l.a) * l.len, ey = l.y + Math.sin(l.a) * l.len; snd('boom', ex, ey); K.puff(ex, ey, 6, 20); for (const e of A.concat([P])) if (e.st !== 'd' && Math.hypot(e.x - ex, e.y - ey) < 26) hurt(e, 25, null) } }
    for (const v of V) {
      if (v.php > v.hp && v.k !== 'fpv') scar(v, Math.min(8, 1 + (v.php - v.hp) / 12 | 0), v.x + rr(-9, 9), v.y + rr(-9, 9)); v.php = v.hp;
      if (v.kx || v.ky) { const nx = v.x + v.kx * dt, ny = v.y + v.ky * dt; if (!blocked(nx, ny, 26)) { v.x = nx; v.y = ny } else { v.kx *= -.3; v.ky *= -.3 } const q = Math.pow(.05, dt); v.kx *= q; v.ky *= q; v.a += (v.kx - v.ky) * dt * .004; if (Math.hypot(v.kx, v.ky) < 4) v.kx = v.ky = 0 }
    }
    for (const p of last) if (!BL.includes(p)) pit(p.x, p.y, 3, 2); last = BL.filter(b => !b.spent && b.l < dt * 2); // пуля ушла в землю
  },
  reset() { pits.clear(); logs = []; last = []; for (const c of chunks.values()) c.cv = null }
};
const upd = update; window.update = dt => { upd(dt); World.update(dt) };
const ng = newGame; window.newGame = function (...a) { const r = ng.apply(this, a); World.reset(); return r };
})();
