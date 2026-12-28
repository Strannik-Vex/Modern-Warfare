// Классика: разрушения зданий с физикой обломков и попадания по частям тела
(() => {
'use strict';
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a), TAU = Math.PI * 2;
let chunks = [], dust = [], labels = [], holes = [];
function debris(x, y, n, col, power, dir) {
  for (let i = 0; i < n; i++) { const a = dir === undefined ? rnd() * TAU : dir + rr(-.8, .8), v = rr(.2, 1) * power; chunks.push({ x, y, z: rr(4, 26), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rr(20, 170), a: rnd() * TAU, w: rr(-12, 12), s: rr(2, 7), col, t: 40 }) }
  if (chunks.length > 500) chunks.splice(0, chunks.length - 500);
}
const puff = (x, y, n, r) => { for (let i = 0; i < n; i++) dust.push({ x: x + rr(-r, r), y: y + rr(-r, r), vx: rr(-18, 18), vy: rr(-18, 18), r: rr(6, 16), t: rr(1, 2.6) }); if (dust.length > 160) dust.splice(0, dust.length - 160) };
const colOf = o => o.t === 's' ? '#b59a63' : o.t === 'w' ? '#8a8d91' : '#9a7a5c';
function stage(o) { // трещины и проломы по мере урона
  o.max = o.max || Math.max(o.hp, 1); const k = o.hp <= 0 ? 3 : o.hp < o.max * .35 ? 2 : o.hp < o.max * .7 ? 1 : 0;
  if (k <= (o.stage || 0)) return; o.stage = k; const w = o.w || 30, h = o.h || 30;
  for (let i = 0; i < k * 3; i++) holes.push({ o, x: rr(-w / 2, w / 2), y: rr(-h / 2, h / 2), r: k > 1 && i < k ? rr(7, 15) : 0, a: rnd() * TAU });
  debris(o.x, o.y, k === 3 ? 90 : 10 * k, colOf(o), k === 3 ? 260 : 100); puff(o.x, o.y, k === 3 ? 45 : 5 * k, w / 2);
  if (k === 3) { shake = Math.max(shake, 14); snd('boom', o.x, o.y); // обрушение калечит тех, кто рядом
    for (const e of A.concat(P.dead ? [] : [P])) if (e.st !== 'd' && Math.abs(e.x - o.x) < w / 2 + 20 && Math.abs(e.y - o.y) < h / 2 + 20) { hurt(e, 35, null); e.legs = 1 } }
}
const ZONES = [['ГОЛОВА', 2.6], ['ТОРС', 1], ['РУКА', .7], ['НОГА', .7]];
window.Dmg = {
  shot(e, b) {
    const sp = Math.hypot(b.vx, b.vy) || 1, off = Math.abs((e.x - b.x) * b.vy - (e.y - b.y) * b.vx) / sp, r = rnd(); // ближе к краю силуэта — конечности
    const z = off > 6 ? (r < .5 ? 2 : 3) : r < .12 ? 0 : r < .68 ? 1 : r < .84 ? 2 : 3, dir = Math.atan2(b.vy, b.vx);
    let d = b.d * ZONES[z][1];
    if (z === 0 && e !== P && e.k === 'assault' && !e.helmet) { e.helmet = 1; d = b.d * .3; labels.push({ x: e.x, y: e.y, s: 'РИКОШЕТ ОТ КАСКИ', t: 1 }); debris(e.x, e.y, 4, '#ffd76a', 180) }
    else if (z !== 1) labels.push({ x: e.x, y: e.y, s: ZONES[z][0], t: 1 });
    if (z === 2) e.arms = 1; if (z === 3) e.legs = 1;
    const n = z === 0 ? 14 : 6; for (let i = 0; i < n; i++) { const a = dir + rr(-.45, .45), v = rr(8, z === 0 ? 70 : 40); if (i < 4) blood(e.x + Math.cos(a) * v, e.y + Math.sin(a) * v, rr(1.5, 4)); part(e.x, e.y, Math.cos(a) * v * 4, Math.sin(a) * v * 4, rr(.2, .5), '#8a1010', rr(2, 4)) }
    hurt(e, d, b.o);
  },
  wall(o, b) {
    const dir = Math.atan2(-b.vy, -b.vx); debris(b.x, b.y, 3, colOf(o), 90, dir); if (rnd() < .4) puff(b.x, b.y, 1, 2);
    holes.push({ o, x: b.x - o.x, y: b.y - o.y, r: 0, dot: 1 }); if (holes.length > 500) holes.shift();
    if (o.t === 'b' && o.hp > 0) { o.max = o.max || o.hp; o.hp -= b.d * .2; bhp.set(o.id, o.hp) }
    if (o.hp !== undefined) stage(o);
  },
  blast(x, y, r) {
    debris(x, y, 30, '#4a3c2c', 220); puff(x, y, 14, r / 4);
    ncs(x, y, r + 200, c => { for (const o of c.o) if ((o.t === 'b' || o.t === 's' || o.t === 'w') && Math.hypot(Math.max(0, Math.abs(o.x - x) - (o.w || 0) / 2), Math.max(0, Math.abs(o.y - y) - (o.h || 0) / 2)) < r) { debris(o.x + rr(-1, 1) * (o.w || 20) / 2, o.y + rr(-1, 1) * (o.h || 20) / 2, 14, colOf(o), 200); setTimeout(() => stage(o), 0) } });
    for (const c of chunks) { const d = Math.hypot(c.x - x, c.y - y); if (d < r && d > 1) { c.vx += (c.x - x) / d * 250; c.vy += (c.y - y) / d * 250; c.vz += 120; c.t = 40 } } // взрыв раскидывает старые обломки
  }
};
function sim(dt) {
  for (const c of chunks) { c.t -= dt; if (!c.vx && !c.vy && !c.z) continue;
    c.vz -= 420 * dt; c.z += c.vz * dt; const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt; c.x = nx; c.y = ny; c.a += c.w * dt;
    if (c.z <= 0) { c.z = 0; c.vz = c.vz < -40 ? -c.vz * .35 : 0; c.vx *= .6; c.vy *= .6; c.w *= .5; if (Math.hypot(c.vx, c.vy) < 6 && !c.vz) c.vx = c.vy = c.w = 0 } }
  chunks = chunks.filter(c => c.t > 0);
  dust = dust.filter(d => (d.t -= dt) > 0); for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.r += 14 * dt }
  labels = labels.filter(l => (l.t -= dt) > 0);
}
// ранения: хромота замедляет, раненая рука мешает стрелять
const upd = update;
window.update = function (dt) {
  const hurtOnes = A.concat([P]).filter(e => e.legs || e.arms).map(e => [e, e.x, e.y, e.cd, e.hp]);
  upd(dt);
  for (const [e, x, y, cd, hp] of hurtOnes) { if (e.legs && !e.veh) { e.x = x + (e.x - x) * .55; e.y = y + (e.y - y) * .55; if (e.st !== 'd' && Math.hypot(e.x - x, e.y - y) > .3 && rnd() < dt * 4) blood(e.x, e.y, rr(1.5, 3)) }
    if (e.arms && e.cd > cd + .02) e.cd *= 1.6; if (e === P && P.hp > hp + 8) P.legs = P.arms = 0 }
  sim(dt);
};
const ren = render;
window.render = function (...a) {
  ren.apply(this, a);
  const g = document.querySelector('canvas').getContext('2d'), Z = cam.z, sx = x => (x - cam.x) * Z + innerWidth / 2, sy = y => (y - cam.y) * Z + innerHeight / 2, seen = (x, y) => Math.abs(x - cam.x) * Z < innerWidth && Math.abs(y - cam.y) * Z < innerHeight;
  g.save(); g.setTransform(devicePixelRatio && g.canvas.width > innerWidth ? g.canvas.width / innerWidth : 1, 0, 0, g.canvas.height > innerHeight ? g.canvas.height / innerHeight : 1, 0, 0);
  for (const q of holes) { const x = q.o.x + q.x, y = q.o.y + q.y; if (!seen(x, y)) continue; g.fillStyle = q.r ? '#14100dcc' : '#1a1410'; g.strokeStyle = '#1a141099'; g.lineWidth = 1.5 * Z;
    if (q.dot) { g.fillRect(sx(x) - 1.5 * Z, sy(y) - 1.5 * Z, 3 * Z, 3 * Z) } else if (q.r) { g.beginPath(); for (let i = 0; i < 7; i++) { const t = q.a + i * .9, r = q.r * (i % 2 ? .6 : 1) * Z; g.lineTo(sx(x) + Math.cos(t) * r, sy(y) + Math.sin(t) * r) } g.fill() } else { g.beginPath(); g.moveTo(sx(x), sy(y)); g.lineTo(sx(x + Math.cos(q.a) * 14), sy(y + Math.sin(q.a) * 14)); g.lineTo(sx(x + Math.cos(q.a + .5) * 26), sy(y + Math.sin(q.a + .5) * 26)); g.stroke() } }
  for (const c of chunks) { if (!seen(c.x, c.y)) continue; g.globalAlpha = Math.min(1, c.t / 4); g.fillStyle = '#0005'; g.fillRect(sx(c.x), sy(c.y), c.s * Z, c.s * .6 * Z); g.save(); g.translate(sx(c.x), sy(c.y - c.z)); g.rotate(c.a); g.fillStyle = c.col; g.fillRect(-c.s * Z / 2, -c.s * Z / 3, c.s * Z, c.s * .7 * Z); g.restore() }
  for (const d of dust) { if (!seen(d.x, d.y)) continue; g.globalAlpha = Math.min(.4, d.t * .25); g.fillStyle = '#b4a896'; g.beginPath(); g.arc(sx(d.x), sy(d.y), d.r * Z, 0, TAU); g.fill() }
  g.globalAlpha = 1; g.font = 'bold 13px monospace'; g.textAlign = 'center'; g.fillStyle = '#ffd24a'; for (const l of labels) g.fillText(l.s, sx(l.x), sy(l.y) - 20 - (1 - l.t) * 20);
  g.restore();
};
const start = newGame; window.newGame = function (...a) { chunks = []; dust = []; labels = []; holes = []; return start.apply(this, a) };
})();
