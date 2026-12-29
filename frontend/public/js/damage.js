// Классика: разрушения зданий с физикой обломков и попадания по частям тела
(() => {
'use strict';
const rnd = Math.random, rr = (a, b) => a + rnd() * (b - a), TAU = Math.PI * 2;
let chunks = [], dust = [], labels = [];
function debris(x, y, n, col, power, dir) {
  for (let i = 0; i < n; i++) { const a = dir === undefined ? rnd() * TAU : dir + rr(-.8, .8), v = rr(.2, 1) * power; chunks.push({ x, y, z: rr(3, 20), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rr(20, 140), s: rr(2, 5), col, t: rr(6, 14) }) }
  if (chunks.length > 260) chunks.splice(0, chunks.length - 260);
}
const colOf = o => o.t === 's' ? '#b59a63' : o.t === 'w' ? '#8a8d91' : '#9a7a5c';
const puff = (x, y, n, r) => { for (let i = 0; i < n; i++) dust.push({ x: x + rr(-r, r), y: y + rr(-r, r), vx: rr(-18, 18), vy: rr(-18, 18), r: rr(5, 12), t: rr(.6, 1.6) }); if (dust.length > 40) dust.splice(0, dust.length - 40) };
// --- кубики: стойкость = урон, нужный чтобы выбить кубик ---
const MAT = { wood: { hp: 5, c: ['#8a6236', '#76522c'] }, brick: { hp: 14, c: ['#a0503a', '#8c4331'] }, concrete: { hp: 34, c: ['#8d9095', '#7b7e83'] }, metal: { hp: 55, c: ['#56656f', '#47545d'] }, leaf: { hp: 3, c: ['#2f5a24', '#3d7030'] } };
function makeVox(w, h, size, mat, keep, floor) {
  const nx = Math.ceil(w / size), ny = Math.ceil(h / size), v = { nx, ny, size, w, h, mat, floor, hp: new Float32Array(nx * ny), cv: document.createElement('canvas'), left: 0 };
  v.cv.width = nx * size; v.cv.height = ny * size; const g = v.cv.getContext('2d');
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (keep((i + .5) * size, (j + .5) * size)) { v.hp[j * nx + i] = MAT[mat].hp; v.left++; g.fillStyle = MAT[mat].c[(i + (j >> (mat === 'brick' ? 0 : 1))) % 2]; g.fillRect(i * size, j * size, size - 1, size - 1) }
  return v;
}
function wallVox(o) { // стены здания: два слоя кубиков, снизу дверь
  if (!o.vox) { const mat = ['wood', 'brick', 'concrete'][Math.abs((o.x * 7 + o.y * 13) | 0) % 3]; o.vox = makeVox(o.w, o.h, 6, mat, (x, y) => o.rural ? Rural.wall(o,o.x-o.w/2+x,o.y-o.h/2+y) : (x < 12 || y < 12 || x > o.w - 12 || y > o.h - 12) && !(y > o.h / 2 && Math.abs(x - o.w / 2) < 24), '#4a4038') }
  return o.vox;
}
// выбить кубики в радиусе: чем сильнее удар и слабее материал, тем больше дыра
function carve(o, v, wx, wy, rad, power) {
  const s = v.size, ox = o.x - o.w / 2, oy = o.y - o.h / 2, g = v.cv.getContext('2d'); let out = 0;
  for (let j = Math.max(0, (wy - oy - rad) / s | 0); j <= Math.min(v.ny - 1, (wy - oy + rad) / s | 0); j++) for (let i = Math.max(0, (wx - ox - rad) / s | 0); i <= Math.min(v.nx - 1, (wx - ox + rad) / s | 0); i++) {
    const k = j * v.nx + i; if (!v.hp[k]) continue; const cx = ox + (i + .5) * s, cy = oy + (j + .5) * s, d = Math.hypot(cx - wx, cy - wy); if (d > rad + s / 2) continue;
    v.hp[k] = Math.max(0, v.hp[k] - power * (1 - d / (rad + s) * .6));
    if (!v.hp[k]) { v.left--; out++; if (v.floor) { g.fillStyle = v.floor; g.fillRect(i * s, j * s, s, s) } else g.clearRect(i * s, j * s, s, s); if (out < (power > 50 ? 70 : 8)) debris(cx, cy, 1, MAT[v.mat].c[out % 2], power > 50 ? 260 : 110, power > 50 ? Math.atan2(cy - wy, cx - wx) : undefined) }
    else { g.fillStyle = '#0003'; g.fillRect(i * s + 1 + rnd() * 2, j * s + 1 + rnd() * 2, 2, 2) }
  }
  if (out > 3) puff(wx, wy, 2, rad / 2);
  if (o.t === 'b' && o.hp > 0) { v.start = v.start || v.left + out; if (v.left < v.start * .3) { o.hp = 0; bhp.set(o.id, 0); debris(o.x, o.y, 90, MAT[v.mat].c[0], 220); puff(o.x, o.y, 25, o.w / 2) } }
}
const leak = o => { if (o.gas && o.vox.left < o.vox.nx * o.vox.ny * .75) { window.Gas?.cloud(o.x, o.y, o.gas); o.gas = 0 } };
function solid(o, v, x, y, r) { // остались ли кубики в этой точке
  const s = v.size, ox = o.x - o.w / 2, oy = o.y - o.h / 2;
  for (let j = Math.max(0, (y - oy - r) / s | 0); j <= Math.min(v.ny - 1, (y - oy + r) / s | 0); j++) for (let i = Math.max(0, (x - ox - r) / s | 0); i <= Math.min(v.nx - 1, (x - ox + r) / s | 0); i++) if (v.hp[j * v.nx + i]) return true;
  return false;
}
// --- декорации: ящики, бочки, скамейки, заборы, машины ---
const KINDS = [['wood', 22, 22], ['metal', 16, 20], ['wood', 40, 10], ['wood', 70, 8], ['metal', 58, 30], ['concrete', 44, 12], ['brick', 36, 10]];
const props = new Map();
function cellProps(cx, cy) {
  const key = cx + ',' + cy; let list = props.get(key); if (list) return list; props.set(key, list = []);
  let h = (cx * 73856093 ^ cy * 19349663) >>> 0; const rand = () => (h = (h * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let n = rand() * 3 | 0; n > 0; n--) { const [mat, w, ht] = KINDS[rand() * KINDS.length | 0], x = cx * 256 + 30 + rand() * 196, y = cy * 256 + 30 + rand() * 196;
    if (!window.Rural?.reserved(x,y) && !solidBase(x, y, Math.max(w, ht) / 2 + 8)) list.push({ t: 'r', prop: 1, r: Math.min(w, ht) / 2, x, y, w, h: ht, gas: w === 16 ? (rand() < .5 ? 'poison' : 'fire') : 0, vox: makeVox(w, ht, 5, mat, () => true, null) }) }
  return list;
}
const near = (x, y, f) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cellProps((x >> 8) + i, (y >> 8) + j)) f(o) };
const ZONES = [['ГОЛОВА', 2.6], ['ТОРС', 1], ['РУКА', .7], ['НОГА', .7]];
const solidBase = blocked;
window.Dmg = {
  kit: { debris, puff, makeVox, carve, solid },
  propAt(x, y, r) { let hit = 0; near(x, y, o => { if (!hit && o.vox.left && Math.abs(o.x - x) < o.w / 2 + r && Math.abs(o.y - y) < o.h / 2 + r && solid(o, o.vox, x, y, r)) hit = o }); return hit },
  shot(e, b) {
    const sp = Math.hypot(b.vx, b.vy) || 1, off = Math.abs((e.x - b.x) * b.vy - (e.y - b.y) * b.vx) / sp, r = rnd(); // ближе к краю силуэта — конечности
    const z = off > 6 ? (r < .5 ? 2 : 3) : r < .12 ? 0 : r < .68 ? 1 : r < .84 ? 2 : 3, dir = Math.atan2(b.vy, b.vx);
    let d = b.d * ZONES[z][1];
    if (z === 0 && e !== P && e.k === 'assault' && !e.helmet) { e.helmet = 1; d = b.d * .3; labels.push({ x: e.x, y: e.y, s: 'РИКОШЕТ ОТ КАСКИ', t: 1 }); debris(e.x, e.y, 3, '#777', 120) }
    else if (z !== 1) labels.push({ x: e.x, y: e.y, s: ZONES[z][0], t: 1 });
    if (z === 2) e.arms = 1; if (z === 3) e.legs = 1;
    const n = z === 0 ? 14 : 6; for (let i = 0; i < n; i++) { const a = dir + rr(-.45, .45), v = rr(8, z === 0 ? 70 : 40); if (i < 4) blood(e.x + Math.cos(a) * v, e.y + Math.sin(a) * v, rr(1.5, 4)); part(e.x, e.y, Math.cos(a) * v * 4, Math.sin(a) * v * 4, rr(.2, .5), '#8a1010', rr(2, 4)) }
    hurt(e, d, b.o);
  },
  wall(o, b) {
    if(o.t==='fixture'){Rural.hurtBlock(o,b.d);return}
    debris(b.x, b.y, 2, colOf(o), 80, Math.atan2(-b.vy, -b.vx));
    if (o.prop) { carve(o, o.vox, b.x, b.y, 4 + b.d * .3, b.d); leak(o); return }
    if (o.t === 'b' && o.hp > 0) { carve(o, wallVox(o), b.x, b.y, 4 + b.d * .25, b.d); }
  },
  blast(x, y, r, d = 100) {
    puff(x, y, 8, r / 4);
    const hit = (o, v) => { if (Math.hypot(Math.max(0, Math.abs(o.x - x) - o.w / 2), Math.max(0, Math.abs(o.y - y) - o.h / 2)) < r) carve(o, v, x, y, r * .75, d * .6) };
    ncs(x, y, r + 200, c => { for (const o of c.o) if (o.t === 'b' && o.hp > 0) hit(o, wallVox(o)); else if(o.t==='fixture'&&o.hp>0){const gap=Math.hypot(Math.max(0,Math.abs(o.x-x)-o.w/2),Math.max(0,Math.abs(o.y-y)-o.h/2));if(gap<r)Rural.hurtBlock(o,d*(1-gap/r))} });
    near(x, y, o => { hit(o, o.vox); leak(o) }); window.World?.blast(x, y, r, d); window.Gas?.alarm(x, y, r * 3);
    for (const c of chunks) { const l = Math.hypot(c.x - x, c.y - y); if (l < r && l > 1) { c.vx += (c.x - x) / l * 200; c.vy += (c.y - y) / l * 200; c.vz += 100 } }
  }
};
function sim(dt) {
  for (const c of chunks) { c.t -= dt; if (!c.vx && !c.vy && !c.z) continue;
    c.vz -= 420 * dt; c.z += c.vz * dt; const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt; c.x = nx; c.y = ny;
    if (c.z <= 0) { c.z = 0; c.vz = c.vz < -40 ? -c.vz * .35 : 0; c.vx *= .6; c.vy *= .6; if (Math.hypot(c.vx, c.vy) < 6 && !c.vz) c.vx = c.vy = 0 } }
  chunks = chunks.filter(c => c.t > 0);
  dust = dust.filter(d => (d.t -= dt) > 0); const w_ = window.Gas?.wind, wx = w_ ? Math.cos(w_.a) * w_.s : 0, wy = w_ ? Math.sin(w_.a) * w_.s : 0; for (const d of dust) { d.x += wx * dt; d.y += wy * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += 14 * dt }
  labels = labels.filter(l => (l.t -= dt) > 0);
}
// ранения: хромота замедляет, раненая рука мешает стрелять
// светящиеся осколки и искры не создаём
const prt = part; window.part = (x, y, vx, vy, l, c, ...r) => { if (/^#(ffa030|ffd05a|ffd76a|b9a97a)$/i.test(c)) return; return prt(x, y, vx, vy, l, c, ...r) };
// пролом в стене пропускает пули, взгляд и людей
const bw = bwall; window.bwall = (o, x, y, r) => bw(o, x, y, r) && (!o.vox || solid(o, o.vox, x, y, r)) ? 1 : 0;
const upd = update;
window.update = function (dt) {
  const hurtOnes = A.concat([P]).filter(e => e.legs || e.arms).map(e => [e, e.x, e.y, e.cd, e.hp]);
  upd(dt);
  for (const b of BL) { if (!b.spent) window.World?.bullet(b); if (b.spent) continue; near(b.x, b.y, o => { if (!b.spent && o.vox.left && solid(o, o.vox, b.x, b.y, 3)) { carve(o, o.vox, b.x, b.y, 4 + b.d * .3, b.d); debris(b.x, b.y, 2, MAT[o.vox.mat].c[1], 80); b.spent = 1; b.l = 0 } }) }
  for (const [e, x, y, cd, hp] of hurtOnes) { if (e.legs && !e.veh) { e.x = x + (e.x - x) * .55; e.y = y + (e.y - y) * .55; if (e.st !== 'd' && Math.hypot(e.x - x, e.y - y) > .3 && rnd() < dt * 4) blood(e.x, e.y, rr(1.5, 3)) }
    if (e.arms && e.cd > cd + .02) e.cd *= 1.6; if (e === P && P.hp > hp + 8) P.legs = P.arms = 0 }
  sim(dt);
};
window.Dmg.draw = function () {
  const g = document.querySelector('canvas').getContext('2d'), Z = cam.z, sx = x => (x - cam.x) * Z + innerWidth / 2, sy = y => (y - cam.y) * Z + innerHeight / 2, seen = (x, y) => Math.abs(x - cam.x) * Z < innerWidth && Math.abs(y - cam.y) * Z < innerHeight;
  g.save(); g.setTransform(devicePixelRatio && g.canvas.width > innerWidth ? g.canvas.width / innerWidth : 1, 0, 0, g.canvas.height > innerHeight ? g.canvas.height / innerHeight : 1, 0, 0);
  const put = o => { if (o.vox && o.vox.left && seen(o.x, o.y)) g.drawImage(o.vox.cv, sx(o.x - o.w / 2), sy(o.y - o.h / 2), o.vox.cv.width * Z, o.vox.cv.height * Z) };
  g.imageSmoothingEnabled = false;
  ncs(cam.x, cam.y, innerWidth / Z / 2 + 200, c => { for (const o of c.o) if (o.t === 'b' && o.hp > 0) { wallVox(o); put(o) } });
  near(cam.x, cam.y, put);
  window.World?.draw(g, sx, sy, Z, seen);
  for (const c of chunks) { if (!seen(c.x, c.y)) continue; g.fillStyle = c.col; g.fillRect(sx(c.x), sy(c.y - c.z), c.s * Z, c.s * Z) }
  for (const d of dust) { if (!seen(d.x, d.y)) continue; g.globalAlpha = Math.min(.4, d.t * .25); g.fillStyle = '#b4a896'; g.beginPath(); g.arc(sx(d.x), sy(d.y), d.r * Z, 0, TAU); g.fill() }
  g.globalAlpha = 1; window.Gas?.draw(g, sx, sy, Z); g.font = 'bold 13px monospace'; g.textAlign = 'center'; g.fillStyle = '#ffd24a'; for (const l of labels) g.fillText(l.s, sx(l.x), sy(l.y) - 20 - (1 - l.t) * 20);
  g.restore();
};
const start = newGame; window.newGame = function (...a) { chunks = []; dust = []; labels = []; props.clear(); return start.apply(this, a) };
})();
