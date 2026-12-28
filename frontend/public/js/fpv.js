// Быстрый ПНВ, детальный FPV-дрон и OSD как у настоящего
(() => {
'use strict';
let noise = null;
// ПНВ без копирования экрана и фильтров: только режимы наложения и один кэш шума
window.nvBoost = function () {
  if (!noise) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 1400; i++) { x.fillStyle = Math.random() < .5 ? '#fff' : '#000'; x.fillRect(Math.random() * 128, Math.random() * 128, 1, 1) } noise = g.createPattern(c, 'repeat') }
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(28,46,28)'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(130,255,140)'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = .09; const k = Math.random() * 128 | 0; g.translate(-k, -k); g.fillStyle = noise; g.fillRect(0, 0, W + 128, H + 128); g.restore();
};
window.drawFpv = function (v) {
  const spin = performance.now() / 28, body = v.rec ? '#2a7f86' : v.nv ? '#3f7d46' : '#8d2a24';
  g.save(); g.translate(v.x, v.y); g.fillStyle = '#0004'; g.beginPath(); g.ellipse(9, 12, 15, 9, 0, 0, 7); g.fill(); g.rotate(v.a); g.lineCap = 'round';
  for (const [x, y] of [[13, 12], [13, -12], [-12, 12], [-12, -12]]) {
    g.strokeStyle = '#1b1d20'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(x, y); g.stroke();
    g.fillStyle = '#c9d2da30'; g.beginPath(); g.arc(x, y, 8.5, 0, 7); g.fill(); g.strokeStyle = '#dfe6ecaa'; g.lineWidth = 1.2; const a = spin * (x * y > 0 ? 1 : -1);
    g.beginPath(); g.moveTo(x - Math.cos(a) * 8, y - Math.sin(a) * 8); g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); g.stroke(); g.fillStyle = '#555c63'; g.beginPath(); g.arc(x, y, 2.8, 0, 7); g.fill() }
  g.fillStyle = '#23262a'; g.fillRect(-9, -5, 18, 10); g.fillStyle = '#d9a51f'; g.fillRect(-7, -3.5, 10, 7); g.fillStyle = '#111'; g.fillRect(-3, -3.5, 2, 7);
  g.fillStyle = body; g.fillRect(4, -4, 5, 8); g.fillStyle = '#0a0a0a'; g.beginPath(); g.arc(10, 0, 2.6, 0, 7); g.fill(); g.fillStyle = '#7fd4ff'; g.fillRect(10, -1, 1.5, 1.5);
  if (!v.rec) { g.fillStyle = '#4b5320'; g.fillRect(-8, -2, 9, 4); g.fillStyle = '#6b7330'; g.fillRect(1, -1.5, 3, 3) }
  g.strokeStyle = '#111'; g.lineWidth = 1; g.beginPath(); g.moveTo(-9, -2); g.lineTo(-17, -6); g.moveTo(-9, 2); g.lineTo(-17, 6); g.stroke(); g.restore();
};
window.fpvHud = function () {
  const v = P.veh; if (v.nv && dark() > .05) nvBoost();
  const t = performance.now(); if (!v.home) v.home = { x: v.x, y: v.y, t };
  const s = Math.max(.55, Math.min(1, Math.min(W / 900, H / 600))), head = Math.round(((v.a * 180 / Math.PI + 90) % 360 + 360) % 360) % 360;
  const spd = Math.round(Math.hypot(v.vx, v.vy) * .25), alt = Math.round(38 + spd * .12 + Math.sin(t / 900) * 2), dist_ = Math.hypot(v.x - v.home.x, v.y - v.home.y) * .06, sec = (t - v.home.t) / 1000 | 0;
  g.save(); g.font = `bold ${Math.round(22 * s)}px monospace`; g.lineWidth = 3; g.strokeStyle = '#000b'; g.fillStyle = '#fff';
  const txt = (str, x, y, al = 'left') => { g.textAlign = al; g.strokeText(str, x, y); g.fillText(str, x, y) };
  const line = (a, b, c, d) => { g.strokeStyle = '#000b'; g.lineWidth = 4; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke() };
  const m = 24 * s, cx = W / 2, cy = H / 2, T0 = 108, B = H - 100; // отступы под панели игры
  txt((104 + v.x / 1e5).toFixed(5) + 'W', W * .14, T0 + 30 * s); txt((39 + v.y / 1e5).toFixed(5) + 'N', W * .86, T0 + 30 * s, 'right'); txt('🛰 14', W - m, T0 + 30 * s, 'right');
  txt(dist_.toFixed(1) + ' м', m, T0 + 62 * s); txt(Math.round(Math.max(0, 99 - dist_ / 30)) + '% 📶', m, T0 + 92 * s);
  // лента курса
  txt('▼', cx, T0 + 44 * s, 'center'); for (let d = 0; d < 360; d += 10) { const off = ((d - head + 540) % 360) - 180; if (Math.abs(off) > 75) continue; const x = cx + off * 2.4 * s; line(x, T0 + 74 * s, x, T0 + (d % 90 ? 82 : 86) * s); if (d % 90 === 0) txt('СВЮЗ'[d / 90], x, T0 + 68 * s, 'center') }
  txt(String(head).padStart(3, '0'), cx, T0 + 112 * s, 'center');
  // шкалы скорости и высоты
  for (const [x, val, dir, unit] of [[W * .23, spd, 1, 'км/ч'], [W * .77, alt, -1, 'м']]) {
    line(x, cy - 100 * s, x, cy + 100 * s); for (let i = -10; i <= 10; i++) { const y = cy + i * 10 * s + (val % 5) * 2 * s; line(x, y, x - dir * (i % 5 ? 7 : 14) * s, y) }
    txt(dir > 0 ? String(val).padStart(3, '0') + '▶' : '◀' + String(val).padStart(4, '0'), x - dir * 22 * s, cy + 8 * s, dir > 0 ? 'right' : 'left'); txt(unit, x - dir * 30 * s, cy + 38 * s, 'center') }
  // прицел
  line(cx - 50 * s, cy, cx - 18 * s, cy); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 9 * s, 0, 7); g.stroke();
  const volts = 13.2 + v.fuel * .036;
  txt('🔋' + volts.toFixed(1) + 'V', m, B - 82 * s); txt((4 + spd * .18).toFixed(1) + 'A', m, B - 54 * s); txt(Math.round((100 - v.fuel) * 24) + ' mAh', m, B - 26 * s);
  txt((Math.cos(t / 700) * 2).toFixed(0) + ' м/с', W - m, B - 82 * s, 'right'); txt('U ' + (volts * .81).toFixed(1) + 'V', W - m, B - 54 * s, 'right'); txt(String(sec / 60 | 0).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'), W - m, B - 26 * s, 'right');
  txt(Math.round(v.fuel) + '%', cx, B - 54 * s, 'center'); txt(v.rec ? '[ЛКМ] отметить  [E] посадка' : '[ЛКМ] подрыв  [E] вернуться', cx, B - 26 * s, 'center');
  g.font = `bold ${Math.round(13 * s)}px monospace`;
  for (const e of A) if (e.t === 'e' && e.st !== 'd' && dist(e, v) < 420) { const x = (e.x - cam.x) * cam.z + W / 2, y = (e.y - cam.y) * cam.z + H / 2; g.strokeStyle = '#f44'; g.lineWidth = 1.5; g.strokeRect(x - 14, y - 14, 28, 28); txt(v.rec ? 'ОБЪЕКТ' : 'ЦЕЛЬ', x - 14, y - 18) }
  g.restore();
};
// дроны не оставляют за собой дым и следы
const prt = part; window.part = (x, y, ...r) => { if (V.some(d => d.k === 'fpv' && d.hp > 0 && Math.abs(d.x - x) < 24 && Math.abs(d.y - y) < 24)) return; return prt(x, y, ...r) };
})();
