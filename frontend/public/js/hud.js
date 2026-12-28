// Компас сверху и красные дуги со стороны полученного урона
(() => {
'use strict';
const TAU = Math.PI * 2, cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:20;pointer-events:none';
const g = cv.getContext('2d'); let hits = [], last = performance.now();
const state = () => {
  if (window.PREF && PREF.hud === 0) return null;
  if (window.Story?.active) { const S = Story.get(); return S && !S.menuOpen && !S.player.dead ? { p: S.player, top: 8 } : null }
  return typeof st !== 'undefined' && st === 'play' && !pan && P && !P.dead ? { p: P, top: 96 } : null;
};
window.Hud = { hit(src) { const s = state(); if (s && src && src.x !== undefined && src !== s.p) { hits.push({ a: Math.atan2(src.y - s.p.y, src.x - s.p.x), t: 1.4 }); if (hits.length > 6) hits.shift() } } };
function frame(n) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (n - last) / 1000); last = n;
  const s = state(); if (!s) { cv.remove(); hits = []; return }
  if (!cv.isConnected) document.body.appendChild(cv);
  const W = innerWidth, H = innerHeight; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H } g.clearRect(0, 0, W, H);
  // дуги урона
  const R = Math.min(W, H) * .33;
  hits = hits.filter(h => (h.t -= dt) > 0);
  for (const h of hits) { const k = Math.min(1, h.t);
    g.lineCap = 'round'; for (const [r, w, a, span] of [[R, 26, .5, .55], [R + 24, 10, .3, .4]]) { g.strokeStyle = `rgba(220,20,20,${a * k})`; g.lineWidth = w; g.beginPath(); g.arc(W / 2, H / 2, r, h.a - span, h.a + span); g.stroke() }
    g.fillStyle = `rgba(220,20,20,${.28 * k})`; g.beginPath(); g.arc(W / 2 + Math.cos(h.a) * (R + 55), H / 2 + Math.sin(h.a) * (R + 55), 22, 0, TAU); g.fill() }
  // компас (в захвате точек есть свой)
  if (!window.Story?.active) return;
  const w = Math.max(220, Math.min(420, W * .32)), x0 = (W - w) / 2, y = s.top, head = ((s.p.a * 180 / Math.PI + 90) % 360 + 360) % 360;
  g.fillStyle = '#0008'; g.fillRect(x0, y, w, 30); g.save(); g.beginPath(); g.rect(x0, y, w, 30); g.clip(); g.textAlign = 'center'; g.font = 'bold 13px monospace';
  const names = { 0: 'С', 45: 'СВ', 90: 'В', 135: 'ЮВ', 180: 'Ю', 225: 'ЮЗ', 270: 'З', 315: 'СЗ' };
  for (let d = 0; d < 360; d += 15) { const off = ((d - head + 540) % 360) - 180, x = W / 2 + off * w / 150;
    g.fillStyle = names[d] ? '#fff' : '#aaa'; g.fillRect(x, y + 22, 1, names[d] ? 8 : 5); if (names[d]) g.fillText(names[d], x, y + 16) }
  g.restore(); g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(W / 2 - 6, y + 31); g.lineTo(W / 2 + 6, y + 31); g.lineTo(W / 2, y + 24); g.fill(); g.font = '11px monospace'; g.textAlign = 'center'; g.fillText(Math.round(head) % 360 + '°', W / 2, y + 43);
}
requestAnimationFrame(frame);
})();
