// СЮЖЕТНЫЙ РЕЖИМ — ядро: карта, освещение, оружие, ИИ, отряд, управление, HUD.
// Не использует механики классического режима (дроны, магазины, строительство, свободный разговор).
(() => {
'use strict';
const Story = window.Story = window.Story || {};
const TS = 32, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
const pick = a => a[rnd() * a.length | 0];
Story.TS = TS; Story.missions = Story.missions || [];
let S = null, mk = null;
Story.get = () => S;

// ---------- звук ----------
let AC = null, NBUF = null;
function ac() { if (AC) return AC; try { AC = new (window.AudioContext || window.webkitAudioContext)(); NBUF = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NBUF.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { } return AC; }
Story.audio = () => { ac(); return { AC, NBUF }; };
function noise(t0, dur, f, q, vol, type) {
  if (!ac()) return; try {
    const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = NBUF; s.loop = true; fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + dur); s.connect(fl); fl.connect(g); g.connect(AC.destination); s.start(t0); s.stop(t0 + dur + .02);
  } catch (e) { }
}
function tone(t0, dur, f0, f1, vol, type) {
  if (!ac()) return; try {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + dur); o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + dur + .02);
  } catch (e) { }
}
function sfx(k, x, y) {
  if (!ac()) return; let v = 1; if (x != null && S && S.player) { v = clamp(1 - hyp(x - S.player.x, y - S.player.y) / 1200, .08, 1); } const t = AC.currentTime;
  if (k === 'shot') { noise(t, .12, 1800, .7, .22 * v); tone(t, .09, 160, 50, .25 * v, 'square'); }
  else if (k === 'supp') { noise(t, .06, 3500, 1, .06 * v); }
  else if (k === 'shotgun') { noise(t, .22, 900, .5, .35 * v); tone(t, .15, 110, 40, .3 * v, 'sawtooth'); }
  else if (k === 'boom') { noise(t, .9, 220, .4, .6 * v, 'lowpass'); tone(t, .7, 90, 25, .5 * v, 'sine'); }
  else if (k === 'flash') { noise(t, .5, 4000, .8, .45 * v); tone(t, .5, 3000, 800, .12 * v, 'sine'); }
  else if (k === 'gas') { noise(t, 1.2, 2500, .5, .15 * v, 'highpass'); }
  else if (k === 'hit') { noise(t, .05, 700, 2, .12 * v); }
  else if (k === 'click') { noise(t, .03, 4000, 3, .08); }
  else if (k === 'ping') { tone(t, .25, 880, 880, .08, 'sine'); }
  else if (k === 'snipe') { noise(t, .5, 600, .4, .5 * v); tone(t, .45, 220, 40, .5 * v, 'sawtooth'); }
  else if (k === 'beep') { tone(t, .08, 1800, 1800, .06 * v, 'square'); }
  else if (k === 'step') { noise(t, .04, 500, 1, .03 * v); }
}
Story.sfx = sfx;

// ---------- оружие ----------
const WP = {
  famas: { n: 'FAMAS F1', dmg: 26, rate: .075, mag: 25, spread: .028, range: 950, pel: 1, snd: 'shot', noise: 900 },
  m9: { n: 'Beretta M9', dmg: 24, rate: .2, mag: 15, spread: .026, range: 650, pel: 1, snd: 'supp', noise: 200 },
  ak: { n: 'AK', dmg: 17, rate: .11, mag: 30, spread: .07, range: 800, pel: 1, snd: 'shot', noise: 900 },
  smg: { n: 'SMG', dmg: 12, rate: .075, mag: 30, spread: .085, range: 520, pel: 1, snd: 'shot', noise: 800 },
  shot: { n: 'Дробовик', dmg: 11, rate: .95, mag: 6, spread: .17, range: 330, pel: 7, snd: 'shotgun', noise: 1000 },
  pist: { n: 'Пистолет', dmg: 15, rate: .38, mag: 12, spread: .06, range: 520, pel: 1, snd: 'shot', noise: 700 },
};
Story.WP = WP;

// ---------- карта ----------
function buildMap() {
  const w = 100, h = 66, t = new Uint8Array(w * h).fill(4), props = [];
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) t[y * w + x] = v };
  const rect = (x, y, ww, hh, v) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) set(i, j, v) };
  const P = (x, y, ww, hh, kind, o) => props.push(Object.assign({ x: x * TS, y: y * TS, w: ww * TS, h: hh * TS, kind, low: 0 }, o || {}));
  // дорога и трава на юге, лётное поле на севере
  rect(0, 58, w, 8, 6); rect(0, 62, w, 4, 7); rect(0, 58, w, 1, 6);
  for (let i = 0; i < w; i += 6) set(i, 60, 8); // разметка
  // терминал
  rect(6, 24, 88, 34, 1); rect(7, 25, 86, 32, 0);
  for (let x = 8; x < 92; x++) set(x, 24, 5); // окна на лётное поле
  rect(21, 24, 3, 1, 3); rect(66, 24, 3, 1, 3); // выходы на лётное поле
  rect(44, 57, 8, 1, 3); // главный вход
  // внутренняя стена между залами
  rect(7, 41, 86, 1, 1); rect(44, 41, 10, 1, 0); rect(20, 41, 3, 1, 3); rect(76, 41, 3, 1, 3);
  // стена food court
  rect(64, 42, 1, 15, 1); rect(64, 46, 1, 4, 3);
  // пост охраны (в зале вылета, восток)
  rect(70, 28, 15, 11, 1); rect(71, 29, 13, 9, 0); rect(70, 33, 1, 2, 3);
  // ----- реквизит: зал регистрации -----
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const x = 12 + c * 12 + (r % 2) * 3, y = 44 + r * 4; if (x < 60) P(x, y, 6, 1.2, 'counter', { v: (c + r) % 3 }); }
  P(8, 50, 12, 4, 'carousel'); P(8, 33, 0.1, 0.1, 'none', { low: 1 });
  for (let i = 0; i < 6; i++) P(24 + i * 6, 54.5, 1.4, 1.4, 'suitcase', { low: 1, col: pick(['#7a3030', '#2f4f7a', '#3f5f3f', '#6a5a2a']) });
  // security checkpoint
  P(45, 40, 1, .6, 'detector', { low: 1 }); P(52, 40, 1, .6, 'detector', { low: 1 });
  P(40, 38.2, 4, 1.4, 'conveyor'); P(55, 38.2, 4, 1.4, 'conveyor');
  // ----- зал вылета: скамейки и стойки гейтов -----
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) { const x = 10 + c * 11, y = 29 + r * 5; if (x + 5 < 68 || x > 86) P(x, y, 5, 1.1, 'bench', { low: 1 }); }
  P(10, 26, 6, 1.3, 'gate'); P(30, 26, 6, 1.3, 'gate'); P(50, 26, 6, 1.3, 'gate');
  P(26, 36, 2, 2, 'pillar'); P(60, 36, 2, 2, 'pillar'); P(36, 44, 2, 2, 'pillar'); P(60, 52, 2, 2, 'pillar');
  // ----- food court -----
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) P(68 + c * 8, 45 + r * 3.4, 1.8, 1.8, 'table', { low: 1 });
  P(70, 54.2, 18, 1.8, 'foodbar'); P(89, 42.5, 2.5, 9, 'foodbar');
  // ----- пост охраны -----
  P(72, 30, 8, 1.2, 'desk'); P(72, 36, 6, 1.2, 'desk'); P(82, 30, 1, 5, 'rack');
  // ----- лётное поле -----
  // самолёты (большие) на дальнем плане; вдоль южной кромки перрона — техника-укрытия
  P(8, 6, 17, 5, 'plane', { v: 0, cover: 1 });
  P(35, 3, 17, 5, 'plane', { v: 1, cover: 1 });
  P(70, 2, 4, 3, 'hangar', { low: 1 }); // вышка (визуально, пули не блокирует)
  P(60, 18.6, 3.4, 3.6, 'stairs', { cover: 1 }); // трап
  P(49, 18.4, 7, 3.6, 'fueltruck', { cover: 1 });
  P(38, 19, 2, 3.4, 'cart', { cover: 1 });
  P(29, 18.6, 2.6, 3.2, 'engine', { cover: 1 });
  P(21, 19.2, 2, 3, 'cart', { cover: 1 });
  P(45, 9, 2, 2, 'cart', { cover: 1 }); P(24, 13, 2.4, 2.4, 'engine', { cover: 1 }); // декор в глубине поля
  // полицейский заслон на западе
  P(14, 13.5, 2.4, 4.8, 'policecar', { cover: 1, v: 0 }); P(14, 21.2, 2.4, 2.8, 'policecar', { cover: 1, v: 1 }); P(13.2, 12, 1.2, 1.5, 'barrier', { cover: 1 });
  // башня-ангар на северо-востоке (визуально) и дальний забор
  rect(84, 1, 12, 7, 1); rect(85, 2, 10, 5, 0); rect(84, 2, 1, 5, 0); // окно снайпера на запад
  return { w, h, t, props, px: w * TS, py: h * TS };
}
function solidTile(m, tx, ty) { if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return true; const v = m.t[ty * m.w + tx]; return v === 1 || v === 5 || v === 9 }
function propHit(m, x, y, r, bulletOnly) { for (const p of m.props) { if (p.kind === 'none' || p.kind === 'plane' && false) continue; if (bulletOnly && p.low) continue; if (x > p.x - r && x < p.x + p.w + r && y > p.y - r && y < p.y + p.h + r) return p } return null }
function blocked(x, y, r) {
  r = r || 9; const m = mk;
  for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) if (solidTile(m, (x + dx) / TS | 0, (y + dy) / TS | 0)) return true;
  return !!propHit(m, x, y, r * .7, false);
}
Story.blocked = blocked;
function bulletBlocked(x, y) { if (solidTile(mk, x / TS | 0, y / TS | 0)) return true; return !!propHit(mk, x, y, 0, true) }
Story.blockedBullet = (x, y) => bulletBlocked(x, y);
function los(x1, y1, x2, y2, maxd) { const d = hyp(x2 - x1, y2 - y1); if (maxd && d > maxd) return false; const n = Math.ceil(d / 10); for (let i = 1; i < n; i++) { const k = i / n; if (bulletBlocked(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k)) return false } return true }
Story.los = los;
const indoor = (x, y) => x > 7 * TS && x < 93 * TS && y > 25 * TS && y < 57 * TS;

// ---------- статическая отрисовка карты ----------
function drawProp(c, p) {
  const x = p.x, y = p.y, w = p.w, h = p.h;
  const rc = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(x + a, y + b, ww, hh) };
  c.save();
  switch (p.kind) {
    case 'tree': { const cx = x + w / 2, cy = y + h / 2; for (const [r, k] of [[w * .95, '#1d3a18'], [w * .65, '#28501f'], [w * .32, '#346128']]) { c.fillStyle = k; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill() } break }
    case 'hut': rc(0, 0, w, h, '#5a3d24'); for (let i = 8; i < h; i += 14) rc(0, i, w, 3, '#3f2a18'); rc(0, 0, w, 8, '#2e1f12'); rc(w / 2 - 14, h - 8, 28, 8, '#c9a35a'); break;
    case 'tree': { const cx = x + w / 2, cy = y + h / 2; for (const [r, k] of [[w * .95, '#1d3a18'], [w * .65, '#28501f'], [w * .32, '#346128']]) { c.fillStyle = k; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill() } break }
    case 'hut': rc(0, 0, w, h, '#5a3d24'); for (let i = 8; i < h; i += 14) rc(0, i, w, 3, '#3f2a18'); rc(0, 0, w, 8, '#2e1f12'); rc(w / 2 - 14, h - 8, 28, 8, '#c9a35a'); break;
    case 'counter': rc(0, 0, w, h, '#5b4a38'); rc(2, 2, w - 4, h - 6, '#c9b99a'); for (let i = 0; i < 3; i++) { rc(10 + i * (w / 3), 4, 14, 8, '#1a1f26'); rc(12 + i * (w / 3), 6, 10, 4, ['#3b6f8f', '#2a4a60', '#3b6f8f'][(i + p.v) % 3]) } rc(0, h - 4, w, 4, '#3a2e22'); break;
    case 'bench': rc(0, 0, w, h, '#2b3038'); for (let i = 0; i < w / 18; i++) rc(i * 18 + 2, 2, 14, h - 4, '#3f6788'); rc(0, h - 3, w, 3, '#1a1d22'); break;
    case 'gate': rc(0, 0, w, h, '#47505c'); rc(4, 4, w - 8, h - 14, '#9fb0bf'); rc(w / 2 - 10, 6, 20, 8, '#1b2a3a'); break;
    case 'carousel': c.fillStyle = '#2a2d31'; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 40) : c.rect(x, y, w, h); c.fill(); c.fillStyle = '#17191c'; c.beginPath(); c.roundRect ? c.roundRect(x + 14, y + 14, w - 28, h - 28, 30) : c.rect(x + 14, y + 14, w - 28, h - 28); c.fill(); c.fillStyle = '#44484f'; c.fillRect(x + 20, y + 20, w - 40, 6); break;
    case 'suitcase': rc(0, 0, w, h, p.col); rc(4, 3, w - 8, 3, 'rgba(0,0,0,.35)'); rc(w / 2 - 3, -3, 6, 4, '#222'); break;
    case 'detector': rc(0, 0, w, h, '#555e69'); rc(0, 0, w, 3, '#c33'); break;
    case 'conveyor': rc(0, 0, w, h, '#2e3238'); rc(3, 3, w - 6, h - 6, '#15171a'); for (let i = 6; i < w - 6; i += 10) rc(i, 4, 2, h - 8, '#2f333a'); break;
    case 'pillar': rc(0, 0, w, h, '#4b5562'); rc(3, 3, w - 6, h - 6, '#6a7788'); break;
    case 'table': c.fillStyle = '#6b4a2b'; c.beginPath(); c.arc(x + w / 2, y + h / 2, w / 2, 0, 7); c.fill(); c.fillStyle = '#8a6a44'; c.beginPath(); c.arc(x + w / 2, y + h / 2, w / 2 - 4, 0, 7); c.fill(); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { c.fillStyle = '#25303a'; c.beginPath(); c.arc(x + w / 2 + dx * (w / 2 + 6), y + h / 2 + dy * (h / 2 + 6), 6, 0, 7); c.fill() } break;
    case 'foodbar': rc(0, 0, w, h, '#4e3a2a'); rc(3, 3, w - 6, h - 6, '#b9a98a'); for (let i = 20; i < Math.max(w, h) - 20; i += 38) { if (w > h) rc(i, 6, 20, 6, '#c0392b'); else rc(6, i, 6, 20, '#e0a030') } break;
    case 'desk': rc(0, 0, w, h, '#37403f'); rc(2, 2, w - 4, h - 4, '#6c7773'); for (let i = 0; i < w / 40; i++) { rc(6 + i * 40, 4, 26, 12, '#101418'); rc(8 + i * 40, 6, 22, 8, i % 2 ? '#2f7a4a' : '#27506f') } break;
    case 'rack': rc(0, 0, w, h, '#22262b'); for (let i = 4; i < h - 4; i += 12) { rc(4, i, w - 8, 8, '#34383e'); rc(w - 12, i + 3, 4, 3, i % 24 ? '#3ad06a' : '#d03a3a') } break;
    case 'hangar': rc(0, 0, w, h, '#3d434b'); rc(6, 6, w - 12, h - 12, '#4f565f'); break;
    case 'plane': {
      const L = w, W = h, cx = x, cy = y + W / 2; c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(cx + L / 2 + 10, cy + 12, L / 2, W / 2.2, 0, 0, 7); c.fill();
      c.fillStyle = '#d6d9dd'; // крылья
      c.beginPath(); c.moveTo(cx + L * .42, cy - W * .12); c.lineTo(cx + L * .18, cy - W * 1.15); c.lineTo(cx + L * .3, cy - W * 1.15); c.lineTo(cx + L * .62, cy - W * .1); c.fill();
      c.beginPath(); c.moveTo(cx + L * .42, cy + W * .12); c.lineTo(cx + L * .18, cy + W * 1.15); c.lineTo(cx + L * .3, cy + W * 1.15); c.lineTo(cx + L * .62, cy + W * .1); c.fill();
      c.fillStyle = '#e9ecef'; c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(cx + 6, cy - W * .5, cx + L * .22, cy - W * .5); c.lineTo(cx + L * .88, cy - W * .35); c.lineTo(cx + L, cy - W * .08); c.lineTo(cx + L, cy + W * .08); c.lineTo(cx + L * .88, cy + W * .35); c.lineTo(cx + L * .22, cy + W * .5); c.quadraticCurveTo(cx + 6, cy + W * .5, cx, cy); c.fill();
      c.fillStyle = p.v ? '#b3202a' : '#1f4e92'; c.fillRect(cx + L * .2, cy - 3, L * .66, 6);
      c.fillStyle = '#233447'; c.beginPath(); c.ellipse(cx + 16, cy, 12, W * .2, 0, 0, 7); c.fill();
      c.fillStyle = '#9aa0a8'; c.beginPath(); c.moveTo(cx + L * .93, cy); c.lineTo(cx + L * 1.0, cy - W * .85); c.lineTo(cx + L * 1.06, cy - W * .85); c.lineTo(cx + L * 1.0, cy); c.lineTo(cx + L * 1.06, cy + W * .85); c.lineTo(cx + L * 1.0, cy + W * .85); c.fill();
      for (const s of [-1, 1]) { c.fillStyle = '#7d848c'; c.beginPath(); c.ellipse(cx + L * .36, cy + s * W * .62, 18, 9, 0, 0, 7); c.fill(); c.fillStyle = '#333'; c.beginPath(); c.ellipse(cx + L * .36 - 14, cy + s * W * .62, 4, 8, 0, 0, 7); c.fill() }
      c.fillStyle = '#9aa0a8'; for (let i = 0; i < 14; i++) c.fillRect(cx + L * .22 + i * L * .045, cy - W * .38, 6, 3);
      break
    }
    case 'stairs': rc(0, 0, w, h, '#6d7580'); for (let i = 0; i < w; i += 8) rc(i, 4, 3, h - 8, '#3b4047'); rc(0, 0, w, 3, '#d69a1a'); rc(0, h - 3, w, 3, '#d69a1a'); break;
    case 'cart': rc(0, 0, w, h, '#555c64'); for (let j = 3; j < h - 8; j += 22) { rc(3, j, w - 6, 18, '#7a4a2a'); rc(5, j + 2, w - 10, 6, '#9a6a3a') } rc(0, h - 4, w, 4, '#222'); break;
    case 'engine': rc(0, 0, w, h, '#848b93'); c.fillStyle = '#2b2f34'; c.beginPath(); c.arc(x + w / 2, y + h / 2, w * .28, 0, 7); c.fill(); break;
    case 'fueltruck': rc(0, 0, w, h, '#b73b2e'); rc(w * .2, 6, w * .72, h - 12, '#d6d6d6'); rc(6, 8, w * .16, h - 16, '#2b4663'); rc(w * .24, h / 2 - 2, w * .64, 4, '#b73b2e'); rc(w - 6, 8, 5, 5, '#222'); break;
    case 'policecar': rc(0, 0, w, h, '#1c3a8a'); rc(4, 4, w - 8, h - 8, '#f2f4f7'); rc(w * .3, 5, w * .4, h - 10, '#27375a'); rc(w * .45, h / 2 - 3, 8, 6, '#c33'); rc(w * .45 + 10, h / 2 - 3, 8, 6, '#38f'); break;
    case 'barrier': for (let j = 0; j < h; j += 20) { rc(0, j, w, 10, '#f2f2f2'); rc(0, j + 10, w, 10, '#d33') } break;
  }
  c.restore();
}
function renderStatic(m) {
  const cv1 = document.createElement('canvas'); cv1.width = m.px; cv1.height = m.py; const c = cv1.getContext('2d');
  const colors = { 0: ['#6f7a86', '#68727e'], 4: ['#4d5155', '#4a4e52'], 6: ['#34373a', '#33363a'], 7: ['#4f7a3a', '#4a7236'], 8: ['#c9c35a', '#c9c35a'], 1: ['#252a31', '#252a31'], 5: ['#7fb2c8', '#7fb2c8'], 3: ['#8b6a3a', '#8b6a3a'], 2: ['#444', '#444'], 9: ['#132510', '#16290f'], 10: ['#dbe3ec', '#d2dbe6'] };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const v = m.t[y * m.w + x], col = colors[v] || colors[0];
    c.fillStyle = col[(x + y) & 1]; c.fillRect(x * TS, y * TS, TS, TS);
    if (v === 0) { c.strokeStyle = 'rgba(255,255,255,.05)'; c.strokeRect(x * TS + .5, y * TS + .5, TS - 1, TS - 1) }
    if (v === 1) { c.fillStyle = '#3a4048'; c.fillRect(x * TS, y * TS, TS, 4) }
    if (v === 5) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x * TS, y * TS + 4, TS, 3); c.fillStyle = '#2a3a48'; c.fillRect(x * TS + TS / 2 - 1, y * TS, 2, TS) }
    if (v === 3) { c.fillStyle = '#2b2b2b'; c.fillRect(x * TS, y * TS, TS, 3); c.fillRect(x * TS, y * TS + TS - 3, TS, 3) }
    if (v === 8) { c.fillStyle = '#c9c35a'; c.fillRect(x * TS + 6, y * TS + 12, TS - 12, 6) }
  }
  // разметка рулёжных дорожек
  c.fillStyle = '#d8c23a'; for (let i = 6; !mk.noWin && i < 94; i += 2) c.fillRect(i * TS, 22 * TS + 10, TS - 6, 5);
  for (let i = 5; i < 95; i += 2) c.fillRect(i * TS, 5 * TS + 14, TS - 10, 4);
  for (let y = 1; y < 22; y++) { c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(2 * TS, y * TS, 3, TS) }
  // пятна и мусор в зале
  for (let i = 0; i < 90; i++) { const x = rr(8 * TS, 92 * TS), y = rr(26 * TS, 56 * TS); if (!propHit(m, x, y, 6)) { c.fillStyle = pick(['rgba(255,255,255,.35)', 'rgba(30,30,30,.25)', 'rgba(150,40,40,.35)', 'rgba(70,90,130,.3)']); c.fillRect(x, y, rr(3, 9), rr(2, 6)) } }
  for (const p of m.props) drawProp(c, p);
  // лучи солнца из окон (косые)
  c.save(); c.fillStyle = 'rgba(255,238,190,.22)';
  for (let x = 10; !mk.noWin && x < 91; x += 5) { c.beginPath(); c.moveTo(x * TS, 25 * TS); c.lineTo((x + 2.4) * TS, 25 * TS); c.lineTo((x + 11) * TS, 40 * TS); c.lineTo((x + 8.6) * TS, 40 * TS); c.fill() }
  c.restore();
  m.sunbeams = []; for (let x = 10; x < 91; x += 5) m.sunbeams.push([[x * TS, 25 * TS], [(x + 2.4) * TS, 25 * TS], [(x + 11) * TS, 40 * TS], [(x + 8.6) * TS, 40 * TS]]);
  // серая версия
  const cv2 = document.createElement('canvas'); cv2.width = m.px; cv2.height = m.py; const c2 = cv2.getContext('2d');
  try { c2.filter = 'grayscale(1) brightness(.78) contrast(1.05)'; c2.drawImage(cv1, 0, 0); c2.filter = 'none' } catch (e) { c2.drawImage(cv1, 0, 0) }
  if (!c2.filter || c2.filter === 'none') { c2.globalCompositeOperation = 'saturation'; c2.fillStyle = '#888'; c2.fillRect(0, 0, m.px, m.py); c2.globalCompositeOperation = 'source-over' }
  m.color = cv1; m.gray = cv2;
}

Story.renderStatic = renderStatic;
// ---------- сущности ----------
let uid = 1;
function mkE(o) { return Object.assign({ id: uid++, x: 0, y: 0, a: 0, hp: 100, mhp: 100, r: 10, sp: 110, cd: 0, rl: 0, ph: 0, dead: 0, state: 'idle', say: '', sayT: 0, hit: 0, blind: 0, gas: 0, vx: 0, vy: 0 }, o) }
Story.mkE = mkE;
function addE(o) { const e = mkE(o); S.ents.push(e); if (e.w && WP[e.w]) { e.mag = WP[e.w].mag; e.ammo = e.ammo ?? 90 } return e }
Story.addE = addE;
function bark(e, txt, t) { if (!e || e.dead) return; e.say = txt; e.sayT = t || 3; if (e.team === 'op' || e.team === 'cap' || e.team === 'cop') sub(e.name, txt, e.col) }
Story.bark = bark;
function sub(who, txt, col) { if (!S || (window.PREF && PREF.subs === 0)) return; S.subs.push({ who, txt, col: col || '#cfe', t: 4.5 }); if (S.subs.length > 4) S.subs.shift() }
Story.sub = sub;
function hurt(e, d, src, kind) {
  if (e === S.player && src && !e.dead) window.Hud?.hit(src);
  if (e.dead || e.immortal) return; if (e.team === 'op' && e.armor) d *= .72; if (e === S.player && window.PREF) d *= [.6, 1, 1.35, 1.8][PREF.diff] ?? 1; e.hp -= d; e.hit = .15; sfx('hit', e.x, e.y);
  if (!window.Gore || Gore.lvl()) { S.blood.push({ x: e.x + rr(-5, 5), y: e.y + rr(-5, 5), r: rr(2, 5), t: 30 }); if (S.blood.length > 160) S.blood.shift() }
  if (src && (kind === 'bullet' || kind === 'shot' || kind === 'blast') && e.team !== 'civ' || kind === 'shot') { const a = src ? Math.atan2(e.y - src.y, e.x - src.x) : rr(0, 6.28), n = Math.round(Math.min(14, 4 + (d / 4 | 0)) * (window.Gore ? Gore.lvl() : 1)); for (let i = 0; i < n; i++) { const v = rr(60, 220), aa = a + rr(-.6, .6); S.parts.push({ x: e.x, y: e.y, vx: Math.cos(aa) * v, vy: Math.sin(aa) * v, t: rr(.25, .6), c: pick(['#6e0909', '#8c0e0e', '#a81414']), s: rr(1.5, 3.2) }) } S.blood.push({ x: e.x + Math.cos(a) * rr(10, 26), y: e.y + Math.sin(a) * rr(10, 26), r: rr(1.5, 3.5), t: 40 }) }
  if (e === S.player) { S.hurtFx = .35; S.sinceHurt = 0 }
  if (e.team === 'op' && !e.bleed && d > (e === S.player ? 5 : 8) && rnd() < (e === S.player ? .4 : .25)) { e.bleed = 1; if (e === S.player) sub('Фантом', 'Кровотечение! H — перевязка.', '#f66') }
  if (src === S.player && e !== S.player && (e.team === 'op' || e.team === 'cap') && e.hp > 0) bark(e, pick(['Свои! Не стреляй!', 'Эй, это я!', 'Огонь по своим!']), 2);
  if (e.team === 'tr' && e.state === 'idle') { e.state = 'combat'; e.react = .3 }
  if (e.hp <= 0) kill(e, src, kind);
}
function kill(e, src, kind) {
  if (e.dead) return;
  if (e.team === 'op' && !e.wounded) {
    const med = S.ents.find(m => m.role === 'medic' && !m.dead && !m.down && m !== e);
    if (e === S.player ? !!med : rnd() < (S.woundChance ?? .8)) {
      e.wounded = 1; e.down = 1; e.hp = e === S.player ? 16 : 14; e.bleed = 1; e.cd = 0;
      if (e === S.player) { S.plDownT = 40; sub('Фантом', 'Тяжело ранен! Ждите медика или H — аптечка.', '#f66'); bark(med, 'Держись, Фантом, я иду!', 3) }
      else { sub('Отряд', e.name + ' тяжело ранен! Нужен медик или аптечка (E).', '#f66'); bark(e, pick(['А-а... я ранен!', 'Меня зацепило!', 'Нужен медик!']), 3) }
      return;
    }
  } e.dead = 1; e.hp = 0; e.deadT = 0; if (!window.Gore || Gore.lvl()) (S.pools || (S.pools = [])).push({ x: e.x, y: e.y, r: 3, max: rr(11, 19), a: rr(0, 6) }); if (S.pools && S.pools.length > 70) S.pools.shift();
  if (e.disg && !e.revealed) { S.kills++; e.team = 'tr'; if (S.onKill) S.onKill(e, src) }
  else if (e.team === 'tr') {
    S.kills++; if (e.kind === 'bomber' && kind !== 'gas') { if (rnd() < .6) explode(e.x, e.y, 95, 70, e) } if (e.disg && !e.revealed) { }
    if (S.onKill) S.onKill(e, src);
  } else if (e.team === 'civ') { if (src && (src === S.player || src.team === 'op')) { S.civKilled++; bark(S.cap, 'Это были гражданские! Осторожнее, сержант!'); } S.civDead++; if (S.onCivKill) S.onCivKill(e, src) }
  else if (e.team === 'op') { sub('Отряд', e.name + ' ранен и выбыл из боя.', '#f66'); if (e === S.player) S.fail = 'Вы погибли.' }
  else if (e.team === 'cap') { S.fail = 'Капитан Лафон погиб.' }
}
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);

function rayCast(x, y, a, range, ownTeam, noPassCiv, ff) {
  const dx = Math.cos(a), dy = Math.sin(a), step = 6; let d = 0;
  while (d < range) {
    d += step; const px = x + dx * d, py = y + dy * d;
    const wallHere = bulletBlocked(px, py);
    for (const e of S.ents) {
      if (e.dead || e.immortal && false || e.hidden) continue; if (e.team === ownTeam && ownTeam !== 'tr' && !(ff && e !== S.player)) continue; if (ownTeam === 'tr' && e.team === 'tr') continue;
      if ((ownTeam === 'op' || ownTeam === 'cap') && (e.team === 'op' || e.team === 'cap') && !(ff && e !== S.player)) continue;
      if (Math.abs(e.x - px) < 12 && Math.abs(e.y - py) < 12 && hyp(e.x - px, e.y - py) < (e.cower ? 9 : 11.5) && (!wallHere || bulletBlocked(e.x, e.y))) return { x: px, y: py, ent: e, d };
    }
    if (wallHere) return { x: px - dx * 3, y: py - dy * 3, wall: 1, d };
  }
  return { x: x + dx * range, y: y + dy * range, d: range };
}
function noiseEvent(x, y, r, from) { r *= (S.noiseScale || 1); if (from && from === S.player && window.Gun?.eq.sil) r *= .3; if (from && from.team === 'op' && r >= 800) S.alarm = 1; for (const e of S.ents) { if (e.dead || e.team !== 'tr') continue; if (e.deaf) continue; if (hyp(e.x - x, e.y - y) < r && (e.state === 'idle' || e.state === 'search') && !e.disg) { e.state = 'search'; e.sx = x; e.sy = y; e.searchT = 8; } if (e.disg && !e.revealed && hyp(e.x - x, e.y - y) < r * .28 && from && from.team === 'op' && los(x, y, e.x, e.y, r)) { reveal(e) } } for (const c of S.ents) { if (c.dead || c.team !== 'civ' || c.disg) continue; if (hyp(c.x - x, c.y - y) < r * .8 && !c.cower) { c.cower = 1; c.panic = 4 } } }
function reveal(e) { if (e.revealed) return; e.revealed = 1; e.team = 'tr'; e.state = 'combat'; e.react = .4; e.w = e.w || 'pist'; e.mag = WP[e.w].mag; e.ammo = 40; e.cower = 0; e.hands = 0; bark(e, pick(['Вы ничего не докажете!', 'Всех заберу с собой!', 'Получайте!'])) }
Story.reveal = reveal;
function fireWeapon(e, aimA, isPlayer) {
  const w = WP[e.w]; if (!w || e.cd > 0 || e.rl > 0) return false;
  if (isPlayer) for (let d = 8; d <= 26; d += 6) if (bulletBlocked(e.x + Math.cos(aimA) * d, e.y + Math.sin(aimA) * d)) return false;
  if (e.mag <= 0) { if ((e.ammo || 0) > 0 || isPlayer && S.ammo[e.w] > 0) startReload(e); return false }
  e.cd = w.rate * (e.team === 'tr' ? 1.5 : 1); e.mag--; e.flash = .05;
  let spread = w.spread * (e.blind > 0 ? 4 : 1) * (e.gas > 0 ? 3 : 1) * (isPlayer ? (md.r ? .55 : 1) * (S.crouch ? .6 : 1) * (e.moving ? 1.5 : 1) : 1);
  const Q = isPlayer && window.Gun ? Gun.eq : {};
  spread *= (Q.sight ? (e.moving ? 1.2 : .8) : 1) * (Q.grip ? .7 : 1) * (Q.laser ? .75 : 1); if (Q.grip) e.cd *= 1.15;
  const mx = e.x + Math.cos(aimA) * 22, my = e.y + Math.sin(aimA) * 22;
  for (let i = 0; i < w.pel; i++) {
    const a = aimA + (rnd() - .5) * 2 * spread; const h = rayCast(mx, my, a, w.range, e.team, undefined, isPlayer && !(window.PREF && PREF.ff === 0));
    S.tracers.push({ x1: mx, y1: my, x2: h.x, y2: h.y, t: .06, c: e.team === 'tr' ? '#ffb070' : '#fff0b0' });
    if (h.ent) { const was = h.ent.dead; hurt(h.ent, w.dmg * (Q.sil ? .9 : 1) * (e.team === 'tr' ? S.diff : 1), e, 'bullet'); if (window.Gun && e === S.player && !was && h.ent.dead && h.ent.team === 'tr') Gun.pay(60) } else if (h.wall) { S.sparks.push({ x: h.x, y: h.y, t: .2 }) }
  }
  if (Q.sil) sfx('click', e.x, e.y); else sfx(w.snd, e.x, e.y); noiseEvent(e.x, e.y, w.noise, e); S.shotNoise = Math.max(S.shotNoise || 0, 1);
  return true;
}
function startReload(e) { const w = WP[e.w]; if (e.rl > 0 || e.mag >= w.mag) return; if (e === S.player) { if (S.ammo[e.w] <= 0) return; e.rl = e.w === 'famas' ? 1.8 : 1.3 } else { if ((e.ammo || 0) <= 0) { e.ammo = 30 } e.rl = 2 } e.rlw = e.w }
function finishReload(e) { const w = WP[e.w]; if (e === S.player) { const need = w.mag - e.mag, take = Math.min(need, S.ammo[e.w]); e.mag += take; S.ammo[e.w] -= take } else { e.mag = w.mag; e.ammo = Math.max(0, (e.ammo || 0) - w.mag) } }
function explode(x, y, r, d, from) {
  sfx('boom', x, y); S.booms.push({ x, y, r, t: .45 }); S.shake = Math.max(S.shake, 14); noiseEvent(x, y, 1100, from);
  for (const e of S.ents) { if (e.dead) continue; const dd = hyp(e.x - x, e.y - y); if (dd < r && los(x, y, e.x, e.y, r + 10)) hurt(e, d * (1 - dd / r), from, 'blast') }
  for (let i = 0; i < 18; i++) S.parts.push({ x, y, vx: rr(-160, 160), vy: rr(-160, 160), t: rr(.4, 1.1), c: pick(['#ffa030', '#555', '#888', '#ffd070']), s: rr(3, 8) });
  S.scorch.push({ x, y, r: r * .45 });
}
function throwGren(from, type, tx, ty) {
  const a = Math.atan2(ty - from.y, tx - from.x), d = Math.min(hyp(tx - from.x, ty - from.y), 430);
  S.gren.push({ x: from.x, y: from.y, tx: from.x + Math.cos(a) * d, ty: from.y + Math.sin(a) * d, ty2: type, t: 0, fuse: 1.5, dur: Math.max(.35, d / 520), from });
}
function detonate(gn) {
  const x = gn.x, y = gn.y;
  if (gn.ty2 === 'frag') explode(x, y, 130, 110, gn.from);
  else if (gn.ty2 === 'flash') { sfx('flash', x, y); S.flashFx = hyp(S.player.x - x, S.player.y - y) < 420 && los(x, y, S.player.x, S.player.y, 450) ? .9 : 0; S.booms.push({ x, y, r: 150, t: .3, white: 1 }); noiseEvent(x, y, 900, gn.from); for (const e of S.ents) { if (e.dead) continue; const dd = hyp(e.x - x, e.y - y); if (dd < 380 && los(x, y, e.x, e.y, 400)) { if (e.team === 'tr') e.blind = 4.5 - dd / 150; if (e.team === 'civ') { e.cower = 1; e.panic = 5 } } } }
  else if (gn.ty2 === 'gas') { sfx('gas', x, y); S.gas.push({ x, y, r: 120, t: 14 }); noiseEvent(x, y, 300, gn.from) }
}
function dropBlood() { }

// ---------- ИИ ----------
function visible(a, b, maxd, fov) {
  const d = dist(a, b); if (d > maxd) return false; const ang = Math.atan2(b.y - a.y, b.x - a.x), da = Math.abs(Math.atan2(Math.sin(ang - a.a), Math.cos(ang - a.a)));
  if (d > 130 && da > fov) return false; return los(a.x, a.y, b.x, b.y, maxd + 5);
}
function moveE(e, dx, dy, dt) {
  const nx = e.x + dx * dt, ny = e.y + dy * dt; let mv = 0;
  if (!blocked(nx, e.y, e.r)) { e.x = nx; mv = 1 } if (!blocked(e.x, ny, e.r)) { e.y = ny; mv = 1 }
  if (mv) { e.ph += hyp(dx, dy) * dt * .07; e.moving = 1 } return mv;
}
function stepTo(e, tx, ty, sp, dt) {
  const d = hyp(tx - e.x, ty - e.y); if (d < 4) return 0; const b = Math.atan2(ty - e.y, tx - e.x);
  for (const o of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) { const an = b + o, dx = Math.cos(an) * sp, dy = Math.sin(an) * sp; if (!blocked(e.x + dx * dt * 4, e.y + dy * dt * 4, e.r)) { moveE(e, dx, dy, dt); e.a = angTo(e.a, an, dt * 9); return 1 } } return 0;
}
function angTo(a, b, k) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k) }
function opponentsOf(e) { return S.ents.filter(o => !o.dead && ((e.team === 'tr') ? (o.team === 'op' || o.team === 'cap' || o.team === 'cop') : (o.team === 'tr' && !(o.disg && !o.revealed)))) }
function nearestVisible(e, list, maxd, fov) { let b = null, bd = 1e9; for (const o of list) { if (o.hidden) continue; const d = dist(e, o); if (d < bd && visible(e, o, maxd, fov)) { bd = d; b = o } } return b }
function gasEffect(e) { for (const g of S.gas) if (hyp(e.x - g.x, e.y - g.y) < g.r) { if (e.team === 'tr') e.gas = 2; if (e.team === 'civ') e.gas = 2; return } }

function thinkTerror(e, dt) {
  e.moving = 0; if (e.cd > 0) e.cd -= dt; if (e.react > 0) e.react -= dt; if (e.rl > 0) { e.rl -= dt; if (e.rl <= 0) finishReload(e) }
  if (e.gas > 0) { e.gas -= dt; if (rnd() < dt * 2) e.say = '*кашляет*', e.sayT = .8; }
  gasEffect(e);
  if (e.blind > 0) { e.blind -= dt; e.a += Math.sin(S.time * 9) * dt * 3; if (rnd() < dt * .8) { e.x += rr(-1, 1) } return }
  const slow = e.gas > 0 ? .55 : 1;
  const foes = opponentsOf(e); const vis = (S.lightsOn ? 760 : 520);
  const tgt = nearestVisible(e, foes, e.kind === 'shotgun' ? 520 : vis, 1.15);
  if (e.kind === 'bomber') return thinkBomber(e, dt, tgt, slow);
  if (tgt) { if (e.state !== 'combat') { e.state = 'combat'; e.react = .45 + rnd() * .4; if (rnd() < .5) bark(e, pick(['Они здесь!', 'Контакт!', 'Огонь!', 'Спецназ!'])) } e.tgt = tgt; e.lastSeen = { x: tgt.x, y: tgt.y }; e.lostT = 6; alertNear(e, tgt) }
  if (e.state === 'combat') {
    if (!tgt) { e.lostT -= dt; if (e.lostT < 0) { e.state = 'search'; e.searchT = 10; e.sx = e.lastSeen?.x ?? e.x; e.sy = e.lastSeen?.y ?? e.y } else if (e.lastSeen && hyp(e.lastSeen.x - e.x, e.lastSeen.y - e.y) > 40) stepTo(e, e.lastSeen.x, e.lastSeen.y, e.sp * .9 * slow, dt); return }
    const t = e.tgt, d = dist(e, t), want = e.kind === 'shotgun' ? 130 : e.kind === 'smg' ? 260 : e.kind === 'pist' ? 300 : 380;
    e.a = angTo(e.a, Math.atan2(t.y - e.y, t.x - e.x), dt * 10);
    e.strT = (e.strT || 0) - dt; if (e.strT < 0) { e.strT = rr(.8, 2); e.strD = rnd() < .5 ? 1 : -1 }
    if (d > want + 60) stepTo(e, t.x, t.y, e.sp * slow, dt); else if (d < want - 80) stepTo(e, e.x * 2 - t.x, e.y * 2 - t.y, e.sp * .8 * slow, dt); else { const sa = Math.atan2(t.y - e.y, t.x - e.x) + 1.57 * e.strD; moveE(e, Math.cos(sa) * e.sp * .6 * slow, Math.sin(sa) * e.sp * .6 * slow, dt) }
    if (e.react <= 0 && d < WP[e.w].range * .85 && Math.abs(Math.atan2(Math.sin(Math.atan2(t.y - e.y, t.x - e.x) - e.a), Math.cos(Math.atan2(t.y - e.y, t.x - e.x) - e.a))) < .25) fireWeapon(e, e.a, false);
    if (e.mag <= 0 && e.rl <= 0) startReload(e);
    if (e.hp < 30 && e.kind !== 'shotgun' && rnd() < dt * .6) { e.strD *= -1 }
    return;
  }
  if (e.state === 'search') { e.searchT -= dt; if (hyp(e.sx - e.x, e.sy - e.y) > 40) { stepTo(e, e.sx, e.sy, e.sp * .75 * slow, dt) } else e.a += dt * 1.5; if (e.searchT < 0) e.state = 'idle'; return }
  // idle: патруль/стойка
  if (e.patrol && e.patrol.length) { const p = e.patrol[e.pi || 0]; if (hyp(p[0] - e.x, p[1] - e.y) < 24) { e.wait = (e.wait || 0) + dt; if (e.wait > rr(1.5, 4)) { e.wait = 0; e.pi = ((e.pi || 0) + 1) % e.patrol.length } e.a += Math.sin(S.time * 1.3 + e.id) * dt * .6 } else stepTo(e, p[0], p[1], e.sp * .45, dt) }
  else e.a += Math.sin(S.time * .7 + e.id) * dt * .5;
}
function alertNear(e, tgt) { if (e.alertedOthers) return; e.alertedOthers = 1; for (const o of S.ents) if (o.team === 'tr' && !o.dead && o !== e && o.state === 'idle' && !o.disg && hyp(o.x - e.x, o.y - e.y) < 420 && los(e.x, e.y, o.x, o.y, 460)) { o.state = 'search'; o.sx = tgt.x; o.sy = tgt.y; o.searchT = 9 } }
function thinkBomber(e, dt, tgt, slow) {
  e.beep = (e.beep || 0) + dt;
  if (tgt && dist(e, tgt) < 520) { if (e.state !== 'combat') { e.state = 'combat'; bark(e, pick(['Всё взлетит!', 'Идите ко мне!', 'Никто не уйдёт!'])) } e.tgt = tgt }
  if (e.state === 'combat' && e.tgt && !e.tgt.dead) { const t = e.tgt; stepTo(e, t.x, t.y, 150 * slow, dt); e.a = Math.atan2(t.y - e.y, t.x - e.x); if (dist(e, t) < 46) { e.dead = 1; e.hp = 0; e.deadT = 0; S.kills++; explode(e.x, e.y, 120, 130, e); if (S.onKill) S.onKill(e, e) } }
  else if (e.patrol) { const p = e.patrol[e.pi || 0]; if (hyp(p[0] - e.x, p[1] - e.y) < 24) e.pi = ((e.pi || 0) + 1) % e.patrol.length; else stepTo(e, p[0], p[1], e.sp * .4, dt) }
}
function thinkCivil(e, dt) {
  e.moving = 0; gasEffect(e); if (e.gas > 0) e.gas -= dt; if (e.panic > 0) e.panic -= dt;
  if (e.disg && !e.revealed) {
    // замаскированный террорист: ведёт себя как гражданский, срывается при угрозе
    const pl = S.player; const dd = dist(e, pl);
    const aimedAt = md.r && dd < 360 && Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - pl.y, e.x - pl.x) - pl.a), Math.cos(Math.atan2(e.y - pl.y, e.x - pl.x) - pl.a))) < .12 && los(pl.x, pl.y, e.x, e.y, 400);
    e.nerv = (e.nerv || 0) + ((dd < 110 ? dt : 0) + (aimedAt ? dt * 2.5 : 0) + (e.hands ? dt * 2 : 0)); if (e.nerv > 4 + e.id % 3) reveal(e); else if (e.hands && e.nerv > .5 && e.cmdHands) { reveal(e); e.hands = 0 }
    if (S.alarm && dd < 260 && los(e.x, e.y, pl.x, pl.y, 300)) reveal(e);
  }
  if (e.hands) { e.hands -= dt; if (e.hands < 0) e.hands = 0; return }
  if (e.cower) { if (e.panic <= 0 && !e.ordered) e.cower = e.ordered ? 1 : 0; return }
  if (e.goal) { if (hyp(e.goal.x - e.x, e.goal.y - e.y) < 30) { if (e.goal.exit) { e.hidden = 1; e.dead = 0; e.evac = 1; S.evac++; if (e.disg && !e.revealed) { S.leaked = (S.leaked || 0) + 1 } } e.goal = null } else stepTo(e, e.goal.x, e.goal.y, e.sp, dt); return }
  if (e.patrol && !e.still) { const p = e.patrol[e.pi || 0]; if (hyp(p[0] - e.x, p[1] - e.y) < 24) { e.wait = (e.wait || 0) + dt; if (e.wait > rr(2, 6)) { e.wait = 0; e.pi = ((e.pi || 0) + 1) % e.patrol.length } } else stepTo(e, p[0], p[1], 40, dt) }
}
const ROLES = { cmd: 'командир', medic: 'медик', breach: 'штурмовик', recon: 'разведчик', lead: 'ведущий' };
Story.ROLES = ROLES;
function medicThink(e, dt) {
  if (e.role !== 'medic') return 0;
  let best = null, bs = -1e9; const hold = S.order === 'hold';
  for (const o of S.ents) { if (o === e || o.dead || o.team !== 'op') continue; const sc = o.down ? 3 : o.bleed ? 2 : o.hp < o.mhp * .45 ? 1 : 0; if (!sc) continue; const d = dist(e, o); if (d > (hold ? 220 : 600)) continue; const v = sc * 1000 - d; if (v > bs) { bs = v; best = o } }
  if (!best) return 0;
  e.a = angTo(e.a, Math.atan2(best.y - e.y, best.x - e.x), dt * 8);
  if (dist(e, best) > 34) { stepTo(e, best.x, best.y, e.sp * 1.4, dt); e.healT = 0; return 1 }
  e.healT = (e.healT || 0) + dt;
  if (e.healT > (best.down ? 2.5 : 1.5)) { e.healT = 0; best.bleed = 0; if (best.down) { best.down = 0; best.hp = 45; S.flags.saved = (S.flags.saved || 0) + 1 } else best.hp = Math.min(best.mhp, best.hp + 30); bark(e, pick(['Держись, брат.', 'Перевязал, вставай.', 'Дыши, живой.', 'Готов, в строй.']), 2.5) }
  return 1
}
function roleThink(e, dt, t) {
  if (e.role === 'breach' && t && (e.gr?.flash ?? 0) > 0 && S.time > (e.fT || 0)) {
    const d = dist(e, t); if (d > 150 && d < 420 && foesNear(e, t, 160) >= 2 && los(e.x, e.y, t.x, t.y, 440)) { e.gr.flash--; e.fT = S.time + 14; bark(e, 'Флешка!', 2); throwGren(e, 'flash', t.x, t.y) }
  }
  if (e.role === 'recon') for (const o of S.ents) { if (!o.disg || o.revealed || o.dead || o.marked) continue; if (dist(e, o) < 380 && los(e.x, e.y, o.x, o.y, 400) && rnd() < dt * .6) { o.marked = 1; bark(e, pick(['Командир, вон тот «пассажир» — на поясе что-то есть.', 'Тот гражданский нервничает. Приглядись.']), 3.5) } }
}
function foesNear(e, t, r) { let n = 0; for (const o of S.ents) if (!o.dead && o.team === t.team && hyp(o.x - t.x, o.y - t.y) < r) n++; return n }
function thinkMate(e, dt) {
  if (medicThink(e, dt)) return;
  e.moving = 0; if (e.cd > 0) e.cd -= dt; if (e.rl > 0) { e.rl -= dt; if (e.rl <= 0) finishReload(e) } if (e.blind > 0) e.blind -= dt;
  const pl = S.player, foes = opponentsOf(e); const t = nearestVisible(e, foes, e.role === 'recon' ? 1050 : 780, 1.4); roleThink(e, dt, t);
  if (t) { e.tgt = t; e.a = angTo(e.a, Math.atan2(t.y - e.y, t.x - e.x), dt * 12); if (S.roe === 'free' || e.tgt.kind === 'bomber' || t.state === 'combat') { if (e.react === undefined) e.react = .35 + rnd() * .3; e.react -= dt; if (e.react <= 0 && Math.abs(Math.atan2(Math.sin(Math.atan2(t.y - e.y, t.x - e.x) - e.a), Math.cos(Math.atan2(t.y - e.y, t.x - e.x) - e.a))) < .2) { fireWeapon(e, Math.atan2(t.y - e.y, t.x - e.x), false); if (e.mag <= 0) startReload(e) } } if (S.mateBark < S.time && rnd() < dt * .3) { S.mateBark = S.time + 6; bark(e, pick(['Контакт!', 'Вижу цель!', 'Противник!', 'Стреляю!'])) } }
  else e.react = undefined;
  let tx, ty, sp = e.sp;
  if (S.order === 'hold' || e.holdPos) { tx = e.hx; ty = e.hy } else if (S.order === 'go') { tx = e.gx; ty = e.gy } else {
    const k = e.slot, back = S.cap && S.carrying ? 55 : 70; const ba = pl.a + Math.PI; const offs = [[-50, 60], [50, 60], [-100, 105], [100, 105]][k % 4];
    tx = pl.x + Math.cos(ba) * back * (offs[1] / 70) + Math.cos(pl.a + 1.57) * offs[0]; ty = pl.y + Math.sin(ba) * back * (offs[1] / 70) + Math.sin(pl.a + 1.57) * offs[0]; if (blocked(tx, ty, 8)) { tx = pl.x; ty = pl.y }
    if (hyp(pl.x - e.x, pl.y - e.y) > 220) sp *= 1.45;
  }
  if (hyp(tx - e.x, ty - e.y) > 26) { stepTo(e, tx, ty, sp, dt); if (!t) e.a = angTo(e.a, Math.atan2(ty - e.y, tx - e.x), dt * 6) } else if (!t) { e.a = angTo(e.a, pl.a, dt * 3) }
  if (!t && S.mateBark < S.time && rnd() < dt * .015) { S.mateBark = S.time + 8; bark(e, pick(e.idleLines || ['Чисто.'])) }
}
function thinkCap(e, dt) {
  if (S.carrying) { e.x = S.player.x + Math.cos(S.player.a) * 16; e.y = S.player.y + Math.sin(S.player.a) * 16; return }
  if (e.down) return; e.moving = 0; if (e.cd > 0) e.cd -= dt; if (e.rl > 0) { e.rl -= dt; if (e.rl <= 0) finishReload(e) }
  thinkMate(Object.assign(e, { slot: e.slot ?? 0 }), dt);
}

// ---------- обновление ----------
function update(dt) {
  const K = keys; S.time += dt; const pl = S.player;
  if (S.shake > 0) S.shake -= dt * 40; if (S.hurtFx > 0) S.hurtFx -= dt; if (S.flashFx > 0) S.flashFx -= dt * .35;
  for (const s of S.subs) s.t -= dt; S.subs = S.subs.filter(s => s.t > 0);
  for (const e of S.ents) { if (e.sayT > 0) e.sayT -= dt; if (e.hit > 0) e.hit -= dt; if (e.flash > 0) e.flash -= dt }
  // игрок
  if (!pl.dead) {
    const mdx = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), mdy = (K.KeyS ? 1 : 0) - (K.KeyW ? 1 : 0); const sprint = K.ShiftLeft && !S.carrying && !(md.r);
    let sp = sprint ? 205 : 140; if (md.r) sp = 80; if (pl.down) sp = 34; if (S.crouch) sp = Math.min(sp, 70); if (window.Gun?.eq.gl) sp *= .92; if (S.carrying) sp = 96;
    const l = hyp(mdx, mdy) || 1; pl.moving = 0; if (mdx || mdy) { moveE(pl, mdx / l * sp, mdy / l * sp, dt); if (S.time - (S.stepT || 0) > (sprint ? .22 : .34)) { S.stepT = S.time; sfx('step', pl.x, pl.y) } }
    S.mouse = { x: S.cam.x + (ms.x - cvW() / 2) / S.z, y: S.cam.y + (ms.y - cvH() / 2) / S.z };
    pl.a = Math.atan2(S.mouse.y - pl.y, S.mouse.x - pl.x);
    if (pl.cd > 0) pl.cd -= dt; if (pl.rl > 0) { pl.rl -= dt; if (pl.rl <= 0) finishReload(pl) }
    if (!S.dialog && !S.paused && !S.carrying && !pl.down && md.l && !S.menuOpen) { const w = WP[pl.w]; if (w.auto === undefined || true) { if (w === WP.m9 || w === WP.shot) { if (md.f) { fireWeapon(pl, pl.a, true); md.f = 0 } } else fireWeapon(pl, pl.a, true) } }
    if (!md.l) md.f = 0;
    if (pl.rl <= 0 && pl.mag <= 0 && S.ammo[pl.w] <= 0) { S.ammo[pl.w] = WP[pl.w].mag * 2; sub('Бык', 'Держи магазины, Фантом!', '#bfe8ff') }
    if (S.carrying && S.cap) { S.cap.hp -= dt * (S.capBleed || .35); if (S.cap.hp <= 0) kill(S.cap) }
    S.sinceHurt = (S.sinceHurt || 0) + dt; if (pl.down) { S.plDownT -= dt; if (S.plDownT <= 0) { pl.bleed = 0; kill(pl, null) } }
    if (S.sinceHurt > 5 && pl.hp < pl.mhp && !S.noRegen && !pl.bleed && !pl.down) pl.hp = Math.min(pl.mhp, pl.hp + dt * 4);
  }
  // гранаты
  for (let i = S.gren.length - 1; i >= 0; i--) { const gn = S.gren[i]; gn.t += dt; const k = Math.min(1, gn.t / gn.dur); const nx = gn.x + (gn.tx - gn.x) * Math.min(1, dt / Math.max(.01, gn.dur - gn.t + dt)); if (!bulletBlocked(nx, gn.y + (gn.ty - gn.y) * Math.min(1, dt / Math.max(.01, gn.dur - gn.t + dt)))) { gn.y += (gn.ty - gn.y) * Math.min(1, dt / Math.max(.01, gn.dur - gn.t + dt)); gn.x = nx } else { gn.tx = gn.x; gn.ty = gn.y } gn.fuse -= dt; if (gn.fuse <= 0) { detonate(gn); S.gren.splice(i, 1) } }
  for (let i = S.gas.length - 1; i >= 0; i--) { const g = S.gas[i]; g.t -= dt; if (g.t <= 0) S.gas.splice(i, 1) }
  for (const e of S.ents) {
    if (e.dead) { e.deadT += dt; continue } if (e.hidden) continue;
    if (e.hp < 60 && e.hp < e.mhp && (e.moving || e.down) && (e.bdT = (e.bdT || 0) - dt) <= 0) { e.bdT = .35; S.blood.push({ x: e.x + rr(-4, 4), y: e.y + rr(-4, 4), r: rr(2, 4), t: 30 }); if (S.blood.length > 160) S.blood.shift() }
    if (e.team === 'op' && e.bleed) { e.hp -= dt * (e.down ? .3 : e === pl ? .7 : .25); if (e.hp <= 0) { e.bleed = 0; kill(e, null) } if (e.dead) continue }
    if (e.team === 'op' && e.down && e !== pl) continue;
    if (e.team === 'tr') thinkTerror(e, dt); else if (e.team === 'civ') thinkCivil(e, dt); else if (e.team === 'op' && e !== pl) thinkMate(e, dt); else if (e.team === 'cap') thinkCap(e, dt);
    if (e.team === 'op' && e.hp < e.mhp * .25 && e !== pl && !e.downed) { }
  }
  for (const t of S.tracers) t.t -= dt; S.tracers = S.tracers.filter(t => t.t > 0);
  for (const t of S.sparks) t.t -= dt; S.sparks = S.sparks.filter(t => t.t > 0);
  for (const t of S.booms) t.t -= dt; S.booms = S.booms.filter(t => t.t > 0);
  for (const p of S.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; p.t -= dt } S.parts = S.parts.filter(p => p.t > 0);
  if (S.script) S.script(dt);
  if (S.fail && !S.failShown) failScreen();
  S.cam.x += (pl.x - S.cam.x) * Math.min(1, dt * 8); S.cam.y += (pl.y - S.cam.y) * Math.min(1, dt * 8);
}
const cvW = () => (typeof W !== 'undefined' ? W : innerWidth), cvH = () => (typeof H !== 'undefined' ? H : innerHeight);

// ---------- отрисовка персонажей ----------
function drawWeapon(c, w, e) {
  c.save();
  if (w === 'famas') { // булл-пап, ствол вперёд (+x), приклад назад
    c.fillStyle = '#1a1c1e'; c.fillRect(2, -3.5, 32, 7); // корпус
    c.fillStyle = '#2a2e33'; c.fillRect(-4, -3, 12, 6); c.fillRect(-8, -2.4, 6, 4.8); // приклад
    c.fillStyle = '#33383e'; c.fillRect(30, -1.6, 14, 3.2); c.fillStyle = '#111'; c.fillRect(42, -2.4, 6, 4.8); // ствол + пламегаситель
    c.fillStyle = '#0d0e0f'; c.fillRect(6, -5.6, 22, 2.4); c.fillStyle = '#4b5057'; c.fillRect(8, -5.8, 18, 1); // ручка-прицел
    c.fillStyle = '#111'; c.fillRect(4, -2, 8, 11); c.fillStyle = '#303439'; c.fillRect(5, 0, 6, 9); // магазин
    c.fillStyle = '#26292d'; c.beginPath(); c.moveTo(14, 2); c.lineTo(18, 2); c.lineTo(17, 9); c.lineTo(13, 9); c.fill(); // рукоять
    c.fillStyle = '#111'; c.fillRect(26, -4.6, 8, 2.2); // лазерный модуль
    c.fillStyle = '#ff2a2a'; c.fillRect(33, -4, 1.6, 1.2); // диод
    c.fillStyle = '#555c64'; c.fillRect(20, 3.6, 10, 1.6); // цевьё
  } else if (w === 'm9') {
    c.fillStyle = '#1b1d20'; c.fillRect(0, -2.6, 17, 4.6); c.fillStyle = '#2d3136'; c.fillRect(1, -2.2, 15, 1.8); c.fillStyle = '#111'; c.fillRect(-1, -2, 4, 6); c.fillStyle = '#222'; c.fillRect(2, 1.8, 6, 3); c.fillStyle = '#0c0c0c'; c.fillRect(14, -2, 6, 3.4); // глушитель
  } else if (w === 'shot') {
    c.fillStyle = '#2b2118'; c.fillRect(-6, -2.5, 16, 5); c.fillStyle = '#111'; c.fillRect(10, -2, 28, 3.4); c.fillStyle = '#222'; c.fillRect(10, 1.4, 22, 2.6); c.fillStyle = '#5a4128'; c.fillRect(18, 1.2, 10, 3.4);
  } else if (w === 'smg') { c.fillStyle = '#16181a'; c.fillRect(0, -3, 24, 6); c.fillStyle = '#0e0f10'; c.fillRect(22, -1.4, 10, 2.8); c.fillStyle = '#222'; c.fillRect(7, 3, 5, 9); c.fillStyle = '#272a2e'; c.fillRect(-6, -1.5, 8, 3) }
  else if (w === 'ak') { c.fillStyle = '#3b2a1b'; c.fillRect(-8, -2.5, 14, 5); c.fillStyle = '#17191b'; c.fillRect(6, -3, 26, 5.4); c.fillStyle = '#0d0d0d'; c.fillRect(30, -1.4, 14, 2.8); c.fillStyle = '#2d1f14'; c.fillRect(18, -3, 10, 2.5); c.fillStyle = '#18191b'; c.beginPath(); c.moveTo(14, 2); c.lineTo(20, 2); c.lineTo(24, 12); c.lineTo(18, 12); c.fill(); }
  else { c.fillStyle = '#1a1a1a'; c.fillRect(0, -2.4, 14, 4.6); c.fillStyle = '#111'; c.fillRect(-1, -2, 4, 6) }
  c.restore();
}
const CLW = { famas: 'ar', ak: 'ar', m9: 'pst', pist: 'pst', smg: 'smg', shot: 'sg' };
function drawMan(c, e, now) {
  if (typeof man !== 'function' || e.carryPose || e.hands || (e.cower && e.team === 'civ' && !e.dead)) return drawManOld(c, e, now);
  const a = e.cl || (e.cl = { uid: e.id, st: '', hp: 100, mhp: 100, hit: 0, fl: 0, ph: 0 });
  const en = e.team === 'tr' || (e.disg && e.revealed), civ = e.team === 'civ' && !en;
  a.x = e.x; a.y = e.y; a.a = e.a; a.hit = e.hit; a.fl = e.flash > 0 ? 1 : 0; a.ph = e.ph || 0; a.mvg = e.moving ? 1 : 0; a.hp = e.hp; a.mhp = e.mhp; a.bl = e.bleed ? 1 : 0;
  a.t = en ? 'e' : civ ? 'c' : 'a'; a.k = civ ? (e.female ? 'woman' : e.elder ? 'elder' : 'man') : e.role === 'medic' ? 'medic' : e.role === 'recon' ? 'scout' : 'assault';
  a.w = CLW[e.w] || 'pst'; a.col = e.col; a.st = e.dead ? 'd' : e.down ? 'w' : '';
  if (e.team === 'op' || e.team === 'cap') { a.dk = '#1b2a3a'; a.acc = '#d1b84a' } else if (e.team === 'cop') { a.dk = '#243a6a'; a.acc = '#8af' } else { a.dk = undefined; a.acc = undefined }
  man(a, false);
  if (e.disg && !e.revealed && !e.dead) { c.save(); c.translate(e.x, e.y); c.rotate(e.a);
    if (e.tell === 'blood' || e.tell === 'both') { c.fillStyle = 'rgba(130,18,18,.8)'; c.beginPath(); c.arc(8, -8, 2.6, 0, 7); c.arc(10, -6, 1.6, 0, 7); c.arc(3, 7, 1.8, 0, 7); c.fill() }
    if (e.tell === 'gun' || e.tell === 'both') { c.fillStyle = '#0c0c0c'; c.fillRect(-1, 8, 6, 3); c.fillRect(2, 10, 2.5, 4.5) }
    c.restore() }
  if (e.kind === 'bomber' && !e.dead) { c.save(); c.translate(e.x, e.y); c.rotate(e.a); c.fillStyle = '#8a1c1c'; for (let i = -8; i < 8; i += 5) c.fillRect(-9, i, 5, 3.4); c.fillStyle = (Math.floor(S.time * (e.state === 'combat' ? 8 : 2)) % 2) ? '#ff2020' : '#400'; c.beginPath(); c.arc(1, 0, 2.2, 0, 7); c.fill(); c.restore() }
}
function drawManOld(c, e, now) {
  const x = e.x, y = e.y, dead = e.dead;
  c.save(); c.translate(x, y);
  if (dead) { c.rotate(e.a + 1.2); c.globalAlpha = .9; const col = e.col || '#333'; c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(2, 3, 16, 9, 0, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, 14, 8, 0, 0, 7); c.fill(); c.fillStyle = e.skin || '#c69a78'; c.beginPath(); c.arc(-14, 0, 6, 0, 7); c.fill(); c.fillStyle = 'rgba(160,20,20,.85)'; c.beginPath(); c.ellipse(2, 4, 12, 7, 0, 0, 7); c.fill(); c.restore(); return }
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(2, 4, 13, 9, 0, 0, 7); c.fill();
  const cower = e.cower && e.team === 'civ'; const arms = e.hands || e.carryPose;
  c.rotate(e.a);
  const step = Math.sin(e.ph * 3) * (e.moving ? 4 : 0);
  // ноги
  c.fillStyle = e.pants || '#222'; c.fillRect(-5 + step, -7, 9, 5); c.fillRect(-5 - step, 2, 9, 5);
  if (cower) { c.scale(.82, .82) }
  // торс
  const body = e.col || '#334'; c.fillStyle = body; c.beginPath(); c.ellipse(0, 0, 8, 12, 0, 0, 7); c.fill();
  if (e.team === 'op' || e.team === 'cap') { c.fillStyle = '#111c28'; c.fillRect(-5, -10, 11, 20); c.fillStyle = '#26323f'; c.fillRect(-3, -8, 4, 16); c.fillStyle = '#c9ced3'; c.fillRect(-5, -10, 2, 4); c.fillStyle = '#d1b84a'; c.fillRect(-1, -9, 3, 1.5); c.fillStyle = '#1b2a3a'; c.fillRect(1, 3, 3, 5) }
  if (e.team === 'tr' || (e.disg && e.revealed)) { c.fillStyle = '#17181a'; c.fillRect(-5, -10, 10, 20); c.fillStyle = '#2b2c2e'; for (let i = -8; i < 8; i += 5) c.fillRect(0, i, 4, 3.5) }
  if (e.kind === 'bomber') { c.fillStyle = '#5a5f45'; c.fillRect(-6, -10, 12, 20); c.fillStyle = '#8a1c1c'; for (let i = -8; i < 8; i += 5) c.fillRect(-4, i, 7, 3.6); c.fillStyle = (Math.floor((S.time * (e.state === 'combat' ? 8 : 2))) % 2) ? '#ff2020' : '#400'; c.beginPath(); c.arc(2, 0, 2.2, 0, 7); c.fill() }
  // руки + оружие
  const wk = e.w && !dead ? e.w : null;
  c.fillStyle = body;
  if (e.carryPose) { // обе руки вперёд, держит тело
    c.fillRect(2, -9, 20, 5); c.fillRect(2, 4, 20, 5); c.fillStyle = '#c69a78'; c.beginPath(); c.arc(23, -6.5, 3, 0, 7); c.arc(23, 6.5, 3, 0, 7); c.fill()
  } else if (arms) { c.fillRect(0, -11, 12, 4); c.fillRect(0, 7, 12, 4); c.fillStyle = e.skin || '#c69a78'; c.beginPath(); c.arc(14, -9, 3, 0, 7); c.arc(14, 9, 3, 0, 7); c.fill() }
  else if (wk) {
    c.save(); c.translate(6, 3); drawWeapon(c, wk, e); c.restore();
    c.fillStyle = body; c.fillRect(0, 2, 14, 4); c.fillRect(2, -8, 18, 4); c.fillStyle = e.skin || '#c69a78'; c.beginPath(); c.arc(16, 4, 3, 0, 7); c.arc(24, -6, 3, 0, 7); c.fill();
    if (e.flash > 0) { c.fillStyle = 'rgba(255,220,120,.95)'; c.beginPath(); const L = wk === 'famas' ? 56 : 40; c.moveTo(L, 3); c.lineTo(L + 14, -2); c.lineTo(L + 8, 3); c.lineTo(L + 14, 8); c.fill() }
  } else { c.fillRect(0, -10, 8, 4); c.fillRect(0, 6, 8, 4) }
  // голова
  if (e.team === 'op' || e.team === 'cap') { c.fillStyle = '#0f1620'; c.beginPath(); c.arc(0, 0, 7.5, 0, 7); c.fill(); c.fillStyle = '#1f2c3b'; c.beginPath(); c.arc(-1, 0, 5.8, 0, 7); c.fill(); c.fillStyle = '#111'; c.fillRect(5, -3, 3, 6); c.fillStyle = '#3a4a5a'; c.fillRect(-4, -1, 9, 2) }
  else if (e.team === 'tr' || (e.disg && e.revealed)) { c.fillStyle = '#c69a78'; c.beginPath(); c.arc(0, 0, 6.5, 0, 7); c.fill(); c.fillStyle = '#0c0c0d'; c.beginPath(); c.arc(-.5, 0, 6.8, .35, 5.9); c.fill(); c.fillRect(1, -2, 5, 4); c.fillStyle = '#cbb'; c.fillRect(4, -2.5, 1.5, 1.5); c.fillRect(4, 1, 1.5, 1.5) }
  else { c.fillStyle = e.skin || '#c69a78'; c.beginPath(); c.arc(0, 0, 6.5, 0, 7); c.fill(); c.fillStyle = e.hair || '#2a1d14'; c.beginPath(); c.arc(-1.5, 0, 6.3, .5, 5.8); c.fill() }
  // знаки замаскированных
  if (e.disg && !e.revealed && !dead) {
    if (e.tell === 'blood' || e.tell === 'both') { c.fillStyle = 'rgba(130,18,18,.8)'; c.beginPath(); c.arc(8, -8, 2.6, 0, 7); c.arc(10, -6, 1.6, 0, 7); c.arc(3, 7, 1.8, 0, 7); c.fill() }
    if (e.tell === 'gun' || e.tell === 'both') { c.fillStyle = '#0c0c0c'; c.fillRect(-1, 8, 6, 3); c.fillRect(2, 10, 2.5, 4.5) }
  }
  c.restore();
}
function drawCapBody(c, cap, carried) {
  c.save(); c.translate(cap.x, cap.y); c.rotate((carried ? S.player.a : cap.a) + (carried ? 1.57 : 1.3));
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(3, 5, 16, 8, 0, 0, 7); c.fill();
  c.fillStyle = '#111c28'; c.beginPath(); c.ellipse(0, 0, 13, 8, 0, 0, 7); c.fill(); c.fillStyle = '#1f2c3b'; c.beginPath(); c.arc(-15, 0, 6.4, 0, 7); c.fill();
  c.fillStyle = '#1b222b'; c.fillRect(8, -5, 14, 4); c.fillRect(8, 1, 14, 4); c.fillStyle = 'rgba(170,22,22,.9)'; c.beginPath(); c.ellipse(1, 4, 7, 4, 0, 0, 7); c.fill();
  c.restore();
}
Story.drawMan = drawMan;

// ---------- рендер ----------
const coneCache = new Map();
function conePts(x, y, a, half, R) {
  const key = (x / 3 | 0) + '|' + (y / 3 | 0) + '|' + (a * 40 | 0) + '|' + R; let pts = coneCache.get(key); if (pts) return pts;
  pts = [[x, y]]; const n = 22;
  for (let i = 0; i <= n; i++) { const an = a - half + (half * 2) * i / n; let d = 0; const dx = Math.cos(an), dy = Math.sin(an); while (d < R) { d += 14; if (bulletBlocked(x + dx * d, y + dy * d)) { d -= 7; break } } pts.push([x + dx * Math.min(d, R), y + dy * Math.min(d, R)]) }
  if (coneCache.size > 80) coneCache.clear(); coneCache.set(key, pts); return pts;
}
function cone(c, x, y, a, half, R, op, alpha) {
  const pts = conePts(x, y, a, half, R);
  c.save(); c.globalCompositeOperation = op; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath();
  const gr = c.createRadialGradient(x, y, 8, x, y, R); gr.addColorStop(0, `rgba(255,255,255,${alpha})`); gr.addColorStop(.7, `rgba(255,255,255,${alpha * .6})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fill(); c.restore();
}
function paintLight(c, op, vx, vy, vw, vh) {
  c.save(); c.globalCompositeOperation = op;
  // улица — полностью освещена
  c.fillStyle = '#fff'; c.beginPath(); c.rect(vx, vy, vw, vh); c.rect(7 * TS, 25 * TS, 86 * TS, 32 * TS); c.fill('evenodd');
  if (S.outdoorOnly) { c.beginPath(); c.rect(vx, vy, vw, vh); c.fill() }
  // солнечные лучи
  if (!mk.noWin) // мягкие лучи: три слоя разной ширины вместо дорогого размытия
    for (const q of mk.sunbeams) for (const k of [0, .55]) for (const d of [0, .2, .4]) { const x = q[0][0] + k * 2.4 * TS, g3 = c.createLinearGradient(x, 25 * TS, x + 8 * TS, 40 * TS); g3.addColorStop(0, 'rgba(255,236,190,.3)'); g3.addColorStop(.5, 'rgba(255,224,165,.11)'); g3.addColorStop(1, 'rgba(255,215,150,0)'); c.fillStyle = g3; c.beginPath(); c.moveTo(x - d * TS, 25 * TS); c.lineTo(x + (.9 + d) * TS, 25 * TS); c.lineTo(x + (10 + 2 * d) * TS, 40 * TS); c.lineTo(x + (7.6 - 2 * d) * TS, 40 * TS); c.fill() }
  const gr = c.createLinearGradient(0, 25 * TS, 0, 28 * TS); gr.addColorStop(0, 'rgba(255,240,210,.55)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = gr; if (!mk.noWin) c.fillRect(8 * TS, 25 * TS, 84 * TS, 3 * TS);
  // входные двери
  for (const [dx, dy] of mk.noWin ? [] : [[45, 52], [22, 21.5], [67, 21.5]]) { const g2 = c.createRadialGradient(dx * TS, dy * TS, 4, dx * TS, dy * TS, 6 * TS); g2.addColorStop(0, 'rgba(255,255,255,.6)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.beginPath(); c.arc(dx * TS, dy * TS, 6 * TS, 0, 7); c.fill() }
  c.restore();
  // фонарики
  const ops = S.ents.filter(e => (e.team === 'op' || e.team === 'cap') && !e.dead && e.light !== 0 && !(e.team === 'cap' && S.carrying));
  for (const e of ops) { if (e.x < vx - 440 || e.x > vx + vw + 440 || e.y < vy - 440 || e.y > vy + vh + 440) continue; if (e === S.player && !S.flashlight) { } else if (e !== S.player || S.flashlight) cone(c, e.x, e.y, e.a, e === S.player ? .42 : .34, e === S.player ? 430 : 320, op, e === S.player ? .98 : .8); c.save(); c.globalCompositeOperation = op; const g3 = c.createRadialGradient(e.x, e.y, 2, e.x, e.y, 90); g3.addColorStop(0, 'rgba(255,255,255,.55)'); g3.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g3; c.beginPath(); c.arc(e.x, e.y, 90, 0, 7); c.fill(); c.restore() }
  for (const g of S.gas) { }
  for (const b of S.booms) { c.save(); c.globalCompositeOperation = op; c.fillStyle = `rgba(255,255,255,${Math.min(1, b.t * 3)})`; c.beginPath(); c.arc(b.x, b.y, b.r * 1.6, 0, 7); c.fill(); c.restore() }
}
let lightC = null, darkC = null, lctx = null, dctx = null;
function render() {
  const c = g, w = cvW(), h = cvH(), z = S.z = clamp(h / 720, .85, 1.35) * 1.05; const pl = S.player;
  if (!lightC || lightC.width !== w || lightC.height !== h) { lightC = document.createElement('canvas'); darkC = document.createElement('canvas'); lightC.width = darkC.width = w; lightC.height = darkC.height = h; lctx = lightC.getContext('2d'); dctx = darkC.getContext('2d') }
  const shk = window.PREF ? PREF.shake : 1, sx = (rnd() - .5) * Math.max(0, S.shake) * shk, sy = (rnd() - .5) * Math.max(0, S.shake) * shk;
  const vx = S.cam.x - w / 2 / z + sx / z, vy = S.cam.y - h / 2 / z + sy / z, vw = w / z, vh = h / z;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#050608'; c.fillRect(0, 0, w, h);
  const T = [z, 0, 0, z, -vx * z, -vy * z];
  // 1) серый мир
  c.setTransform(...T); const sxs = Math.max(0, vx), sys = Math.max(0, vy), swd = Math.min(mk.px - sxs, vw + (vx < 0 ? vx : 0)), shd = Math.min(mk.py - sys, vh + (vy < 0 ? vy : 0));
  if (swd > 0 && shd > 0) c.drawImage(mk.gray, sxs, sys, swd, shd, sxs, sys, swd, shd);
  // 2) цветной мир через маску света
  lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, w, h); lctx.setTransform(...T); paintLight(lctx, 'source-over', vx, vy, vw, vh);
  lctx.globalCompositeOperation = 'source-in'; if (swd > 0 && shd > 0) lctx.drawImage(mk.color, sxs, sys, swd, shd, sxs, sys, swd, shd); lctx.globalCompositeOperation = 'source-over';
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(lightC, 0, 0);
  c.setTransform(...T);
  // следы
  for (const s of S.scorch) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill() }
  for (const b of S.blood) { c.fillStyle = 'rgba(120,10,10,.75)'; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill() }
  // газ
  for (const gs of S.gas) { const k = Math.min(1, gs.t / 3); for (let i = 0; i < 9; i++) { const an = i * .7 + S.time * .25, rr2 = gs.r * (.35 + (i % 3) * .28); c.fillStyle = `rgba(210,220,190,${.16 * k})`; c.beginPath(); c.arc(gs.x + Math.cos(an) * rr2 * .55, gs.y + Math.sin(an) * rr2 * .55, gs.r * .5, 0, 7); c.fill() } }
  // лужи крови под телами (растут)
  if (S.pools) for (const p of S.pools) { if (p.r < p.max) p.r += .06; if (p.x < vx - 30 || p.x > vx + vw + 30 || p.y < vy - 30 || p.y > vy + vh + 30) continue; c.fillStyle = 'rgba(70,6,6,.82)'; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * .78, p.a, 0, 7); c.fill(); c.fillStyle = 'rgba(120,14,14,.5)'; c.beginPath(); c.ellipse(p.x - p.r * .15, p.y - p.r * .12, p.r * .6, p.r * .42, p.a, 0, 7); c.fill() }
  // трупы и тела
  for (const e of S.ents) if (e.dead && !e.hidden && e.x > vx - 60 && e.x < vx + vw + 60 && e.y > vy - 60 && e.y < vy + vh + 60) drawMan(c, e);
  // видимость и живые
  const viewers = S.ents.filter(e => (e.team === 'op' || e.team === 'cap') && !e.dead);
  for (const e of S.ents) {
    if (e.dead || e.hidden || (S.carrying && e === pl)) continue; let a = 1;
    if (e.team === 'tr' || e.team === 'civ') { let seen = false, lit = false; for (const v of viewers) { if (dist(v, e) < 700 && los(v.x, v.y, e.x, e.y, 720)) { seen = true; break } } if (seen) e.seenTill = S.time + 1.5; const hold = (e.seenTill || 0) - S.time; if (!seen && !S.showAll && !(hold > 0)) continue; if (S.minimap && e.team === 'tr' && !seen) continue; a = indoor(e.x, e.y) ? (hyp(e.x - pl.x, e.y - pl.y) < 300 ? .95 : .8) : 1; if (!seen && !S.showAll) a *= Math.min(1, hold / .6) }
    if (e.team === 'cap' && S.carrying) { continue }
    c.globalAlpha = a; if (e.team === 'cap' && e.down) drawCapBody(c, e, false); else drawMan(c, e); c.globalAlpha = 1;
    if (e.sayT > 0 && e.say && e.team !== 'op' && e.team !== 'cap') { c.font = '12px Consolas'; c.textAlign = 'center'; const tw = c.measureText(e.say).width; c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(e.x - tw / 2 - 4, e.y - 34, tw + 8, 16); c.fillStyle = '#ffd9a0'; c.fillText(e.say, e.x, e.y - 22) }
  }
  if (S.carrying && S.cap) { drawMan(c, Object.assign(pl, { carryPose: 1 })); drawCapBody(c, Object.assign(S.cap, { x: pl.x + Math.cos(pl.a) * 28, y: pl.y + Math.sin(pl.a) * 28 }), true) } else pl.carryPose = 0;
  // гранаты
  for (const gn of S.gren) { c.fillStyle = gn.ty2 === 'frag' ? '#3a4a2a' : gn.ty2 === 'flash' ? '#bbb' : '#8a9a6a'; c.beginPath(); c.arc(gn.x, gn.y, 4, 0, 7); c.fill() }
  // трассеры/искры/взрывы
  for (const t of S.tracers) { c.strokeStyle = t.c; c.globalAlpha = Math.min(1, t.t * 18); c.lineWidth = 1.5; c.beginPath(); c.moveTo(t.x1, t.y1); c.lineTo(t.x2, t.y2); c.stroke(); c.globalAlpha = 1 }
  for (const s of S.sparks) { c.fillStyle = '#ffd070'; c.fillRect(s.x - 2, s.y - 2, 4, 4) }
  for (const p of S.parts) { c.fillStyle = p.c; c.globalAlpha = Math.min(1, p.t * 2); c.fillRect(p.x, p.y, p.s, p.s); c.globalAlpha = 1 }
  for (const b of S.booms) { c.fillStyle = b.white ? `rgba(255,255,255,${b.t * 3})` : `rgba(255,170,60,${b.t * 1.8})`; c.beginPath(); c.arc(b.x, b.y, b.r * (1.2 - b.t) * .8, 0, 7); c.fill() }
  // лазерный указатель игрока
  if (!pl.dead && !S.carrying && pl.w === 'famas') { const a = pl.a, mx = pl.x + Math.cos(a) * 54, my = pl.y + Math.sin(a) * 54; const h2 = rayCast(mx, my, a, 700, 'op'); c.strokeStyle = 'rgba(255,40,40,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(mx, my); c.lineTo(h2.x, h2.y); c.stroke(); c.fillStyle = '#ff3030'; c.shadowColor = '#f00'; c.shadowBlur = 12; c.beginPath(); c.arc(h2.x, h2.y, 3, 0, 7); c.fill(); c.shadowBlur = 0 }
  for (const e of S.ents) if ((e.team === 'op') && e !== pl && !e.dead && e.w === 'famas' && S.time % 1 < 2) { const mx = e.x + Math.cos(e.a) * 54, my = e.y + Math.sin(e.a) * 54; const h2 = rayCast(mx, my, e.a, 420, 'op'); c.strokeStyle = 'rgba(255,40,40,.14)'; c.beginPath(); c.moveTo(mx, my); c.lineTo(h2.x, h2.y); c.stroke(); c.fillStyle = 'rgba(255,50,50,.7)'; c.beginPath(); c.arc(h2.x, h2.y, 2, 0, 7); c.fill() }
  for (const o of S.objects) if (!o.done && !o.hidden) { const k = (Math.sin(S.time * 4) + 1) / 2; c.strokeStyle = `rgba(255,224,138,${.4 + k * .5})`; c.lineWidth = 2; c.beginPath(); c.arc(o.x, o.y, 18 + k * 6, 0, 7); c.stroke() }
  for (const e of S.ents) if ((S.hintDisg || e.marked) && e.disg && !e.revealed && !e.dead && !e.hidden && los(pl.x, pl.y, e.x, e.y, 520)) { c.strokeStyle = `rgba(255,70,70,${.15 + (Math.sin(S.time * 3 + e.id) + 1) * .08})`; c.lineWidth = 1.5; c.beginPath(); c.arc(e.x, e.y, 17, 0, 7); c.stroke() }
  // 3) затемнение
  if (S.nv) { c.fillStyle = 'rgba(60,255,90,.14)'; c.fillRect(vx, vy, vw, vh) }
  if (!S.outdoorOnly && !S.nv) { dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over'; dctx.clearRect(0, 0, w, h); dctx.fillStyle = 'rgba(3,6,11,.62)'; dctx.fillRect(0, 0, w, h); dctx.setTransform(...T); paintLight(dctx, 'destination-out', vx, vy, vw, vh); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(darkC, 0, 0); c.setTransform(...T) }
  // эффект маркеров/снайпер
  if (S.drawWorldFx) S.drawWorldFx(c);
  // реплики над союзниками
  for (const e of S.ents) if ((e.team === 'op' || e.team === 'cap' || e.team === 'cop') && e.sayT > 0 && !e.dead && !(e.team === 'cap' && S.carrying)) { c.font = '12px Consolas'; c.textAlign = 'center'; const tw = c.measureText(e.say).width; c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(e.x - tw / 2 - 4, e.y - 36, tw + 8, 16); c.fillStyle = '#bfe8ff'; c.fillText(e.say, e.x, e.y - 24) }
  c.setTransform(1, 0, 0, 1, 0, 0);
  hud(c, w, h);
}
function hud(c, w, h) {
  const pl = S.player; c.textAlign = 'left';
  if (S.hurtFx > 0) { const gr = c.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, h * .8); gr.addColorStop(0, 'rgba(160,0,0,0)'); gr.addColorStop(1, `rgba(160,0,0,${Math.min(.7, S.hurtFx * 2)})`); c.fillStyle = gr; c.fillRect(0, 0, w, h) }
  if (S.flashFx > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(1, S.flashFx)})`; c.fillRect(0, 0, w, h) }
  // цель
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(14, 14, 420, 44 + (S.objSub ? 18 : 0)); c.fillStyle = '#e6d8a0'; c.font = 'bold 13px Consolas'; c.fillText('ЗАДАЧА', 24, 33); c.font = '15px Consolas'; c.fillStyle = '#fff'; c.fillText(S.obj || '', 24, 52); if (S.objSub) { c.font = '12px Consolas'; c.fillStyle = '#9fb7c7'; c.fillText(S.objSub, 24, 70) }
  // здоровье
  c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(14, h - 74, 270, 60); c.fillStyle = '#2b2f33'; c.fillRect(24, h - 40, 160, 10); c.fillStyle = pl.hp > 40 ? '#4fcf6a' : '#e04040'; c.fillRect(24, h - 40, 160 * Math.max(0, pl.hp) / pl.mhp, 10); c.fillStyle = '#fff'; c.font = '12px Consolas'; c.fillText('Фантом · ' + ROLES.lead + ' · ' + Math.max(0, pl.hp | 0) + '%', 24, h - 46); if (pl.bleed) { c.fillStyle = '#ff5a5a'; c.fillText('КРОВОТЕЧЕНИЕ', 196, h - 46) }
  c.font = 'bold 14px Consolas'; c.fillText((WP[pl.w].n) + '  ' + pl.mag + ' / ' + S.ammo[pl.w], 24, h - 22);
  const gl = [['3', 'ОСКОЛ.', S.gr.frag, 'frag'], ['4', 'СВЕТОШУМ.', S.gr.flash, 'flash'], ['5', 'ГАЗ', S.gr.gas, 'gas']]; c.font = '11px Consolas';
  c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(300, h - 74, 330, 60); c.font = '12px Consolas'; gl.forEach((x, i) => { c.fillStyle = S.grSel === x[3] ? '#ffe08a' : '#9fb0bd'; c.fillText(x[0] + '  ' + x[1] + '  ×' + x[2], 312 + i * 104, h - 46) });
  c.fillStyle = '#9fb0bd'; c.fillText('G — бросить · F — фонарь · N — ПНВ · C — присесть · H — аптечка (' + S.med + ') · Q — приказы · E — действие', 312, h - 24); c.fillText('Приказ: ' + ({ follow: 'за мной', hold: 'держать', go: 'вперёд' }[S.order]) + ' · огонь: ' + (S.roe === 'free' ? 'свободно' : 'по приказу'), 312, h - 10 + 0);
  // отряд
  let i = 0; for (const e of S.ents) if (e.team === 'op' && e !== pl || e.team === 'cap') { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(w - 190, 14 + i * 24, 176, 20); c.fillStyle = e.dead ? '#a33' : '#cfe'; c.font = '12px Consolas'; c.fillText(e.name + (e.role ? ' · ' + ROLES[e.role].slice(0, 7) : '') + (e.dead ? ' ✝' : e.down ? ' ✚' : e.bleed ? ' •' : ''), w - 184, 28 + i * 24); c.fillStyle = '#2b2f33'; c.fillRect(w - 80, 20 + i * 24, 60, 7); c.fillStyle = e.hp > 40 ? '#4fcf6a' : '#e04040'; c.fillRect(w - 80, 20 + i * 24, 60 * Math.max(0, e.hp) / e.mhp, 7); i++ }
  // радар (камеры охраны)
  if (S.minimap) { const mw = 190, mh = 125, mx = w - mw - 14, my = 14 + i * 24 + 10; c.fillStyle = 'rgba(0,10,14,.75)'; c.fillRect(mx, my, mw, mh); c.strokeStyle = '#3a6; '; c.strokeRect(mx, my, mw, mh); const k = mw / mk.px; c.fillStyle = 'rgba(80,130,100,.5)'; for (let ty = 24; ty < 58; ty++) for (let tx = 6; tx < 94; tx++) if (mk.t[ty * mk.w + tx] === 1) c.fillRect(mx + tx * TS * k, my + (ty - 20) * TS * k * 1.0 - 0, 1.2, 1.2); for (const e of S.ents) { if (e.dead || e.hidden) continue; if (e.team === 'tr' && !(e.disg && !e.revealed)) { c.fillStyle = '#f44'; c.fillRect(mx + e.x * k - 1, my + (e.y - 20 * TS) * k - 1, 3, 3) } else if (e.team === 'op' || e.team === 'cap') { c.fillStyle = '#5cf'; c.fillRect(mx + e.x * k - 1, my + (e.y - 20 * TS) * k - 1, 3, 3) } } c.fillStyle = '#6fd'; c.font = '10px Consolas'; c.fillText('КАМЕРЫ ОХРАНЫ', mx + 6, my + 12) }
  // подсказка
  if (S.prompt && !S.dialog) { c.font = '14px Consolas'; c.textAlign = 'center'; const tw = c.measureText(S.prompt).width; c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(w / 2 - tw / 2 - 10, h / 2 + 90, tw + 20, 26); c.fillStyle = '#ffe08a'; c.fillText(S.prompt, w / 2, h / 2 + 108); c.textAlign = 'left' }
  // субтитры
  c.textAlign = 'center'; S.subs.forEach((s, i) => { c.font = '15px Consolas'; const line = s.who + ': ' + s.txt; const tw = c.measureText(line).width; const yy = h - 96 - (S.subs.length - 1 - i) * 24; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(w / 2 - tw / 2 - 10, yy - 16, tw + 20, 22); c.fillStyle = s.col; c.fillText(s.who + ':', w / 2 - tw / 2 + c.measureText(s.who + ':').width / 2, yy); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(' ' + s.txt, w / 2 - tw / 2 + c.measureText(s.who + ':').width, yy); c.textAlign = 'center' }); c.textAlign = 'left';
  // прицел: без модулей маркера нет
  if (!S.dialog && !S.paused && !S.carrying && S.mouse && window.Gun) { const p = S.player, X = (p.x - S.cam.x) * S.z + w / 2, Y = (p.y - S.cam.y) * S.z + h / 2;
    if (Gun.eq.laser) { c.strokeStyle = 'rgba(255,40,40,.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X + Math.cos(p.a) * 22 * S.z, Y + Math.sin(p.a) * 22 * S.z); c.lineTo(ms.x, ms.y); c.stroke(); if (Math.random() < .02) noiseEvent(S.mouse.x, S.mouse.y, 70, p) }
    if (Gun.eq.sight) { c.fillStyle = '#ff2a2a'; c.shadowColor = '#f00'; c.shadowBlur = 8; c.beginPath(); c.arc(ms.x, ms.y, 3, 0, 7); c.fill(); c.shadowBlur = 0 }
    if (Gun.eq.gl) { c.fillStyle = '#eee'; c.textAlign = 'center'; c.fillText('B: ' + Gun.gl, ms.x, ms.y + 22) } }
  if (S.banner) { S.banner.t -= 1 / 60; c.textAlign = 'center'; c.fillStyle = `rgba(0,0,0,${Math.min(.6, S.banner.t)})`; c.fillRect(0, h * .3, w, 90); c.fillStyle = `rgba(255,240,200,${Math.min(1, S.banner.t)})`; c.font = 'bold 34px Consolas'; c.fillText(S.banner.a, w / 2, h * .3 + 42); c.font = '16px Consolas'; c.fillText(S.banner.b || '', w / 2, h * .3 + 70); c.textAlign = 'left'; if (S.banner.t <= 0) S.banner = null }
  if (S.drawHud) S.drawHud(c, w, h);
  if (S.fade > 0) { c.fillStyle = `rgba(0,0,0,${Math.min(1, S.fade)})`; c.fillRect(0, 0, w, h) }
}

// ---------- ввод, диалоги, приказы ----------
function nearestInteract() {
  const pl = S.player; let best = null, bd = 70;
  for (const e of S.ents) { if (e.hidden) continue; const d = dist(e, pl); if (d > bd) continue; if (e.team === 'op' && e.down && e !== S.player && !e.dead) { best = { e, k: 'revive', txt: 'E — поднять: ' + e.name + ' (аптечек: ' + S.med + ')' }; bd = d } else if (e.team === 'cap' && e.down && !S.carrying) { best = { e, k: 'carry', txt: 'E — взять капитана' }; bd = d } else if (e.talk && !e.dead) { best = { e, k: 'talk', txt: 'E — говорить: ' + e.name }; bd = d } else if (e.team === 'civ' && !e.dead && !e.talk) { best = { e, k: 'order', txt: 'E — приказ гражданскому' }; bd = d } }
  for (const o of S.objects) if (!o.done && !o.hidden && hyp(o.x - pl.x, o.y - pl.y) < (o.r || 60)) { best = { o, k: 'obj', txt: 'E — ' + o.label }; bd = 0 }
  return best;
}
function openOverlay(html) { let d = document.getElementById('sty'); if (!d) { d = document.createElement('div'); d.id = 'sty'; d.style.cssText = 'position:fixed;left:50%;bottom:34px;transform:translateX(-50%);width:min(820px,94vw);background:rgba(8,12,18,.93);border:1px solid #6a7f93;border-radius:8px;padding:16px 20px;color:#e8eef2;font:15px Consolas,monospace;z-index:20'; document.body.appendChild(d) } d.innerHTML = html; d.style.display = 'block' }
function closeOverlay() { const d = document.getElementById('sty'); if (d) d.style.display = 'none' }
Story.dialog = function (node) {
  // node: {who,col,text,choices:[{t,fn}], next}
  S.dialog = node; S.menuOpen = 1; const who = node.who || '', ch = node.choices;
  const esc = s => String(s).replace(/</g, '&lt;');
  openOverlay(`<div style="color:${node.col || '#8fd'};font-weight:bold;margin-bottom:6px">${esc(who)}</div><div style="line-height:1.45;margin-bottom:10px">${esc(node.text)}</div>` + (ch && ch.length ? ch.map((c, i) => `<div class="stc" data-i="${i}" style="padding:7px 10px;margin:4px 0;border:1px solid #46586a;border-radius:5px;cursor:pointer;background:rgba(40,60,80,.55)">${i + 1}. ${esc(c.t)}</div>`).join('') : `<div style="color:#8aa;font-size:12px">Пробел — далее</div>`));
  const d = document.getElementById('sty'); if (ch) d.querySelectorAll('.stc').forEach(el => el.onclick = () => choose(+el.dataset.i));
  d.onclick = ch ? null : () => choose(-1);
};
function choose(i) {
  const n = S.dialog; if (!n) return; sfx('click'); const c = n.choices && n.choices[i]; S.dialog = null; S.menuOpen = 0; closeOverlay(); S.lastChoice = c ? c.t : null;
  if (c) { if (c.set) Object.assign(S.flags, c.set); if (c.fn) c.fn(S); if (c.say) { sub('Фантом', c.say, '#ffe08a') } if (c.next) return Story.dialog(typeof c.next === 'function' ? c.next(S) : c.next) } else if (n.done) n.done(S); if (c && n.done && !c.next) n.done(S);
}
Story.say = (who, text, col, done) => Story.dialog({ who, text, col, done });
function orderMenu() {
  if (S.dialog || S.paused) return; S.menuOpen = 1; S.cmdOpen = 1;
  const items = [['1', 'За мной', () => { S.order = 'follow'; mateAck('Принял.') }], ['2', 'Держать позицию', () => { for (const e of S.ents) if (e.team === 'op' && e !== S.player) { e.hx = e.x; e.hy = e.y } S.order = 'hold'; mateAck('Держим.') }], ['3', 'Вперёд, в точку', () => { const m = S.mouse; for (const e of S.ents) if (e.team === 'op' && e !== S.player) { e.gx = m.x + rr(-40, 40); e.gy = m.y + rr(-40, 40) } S.order = 'go'; mateAck('Выдвигаемся!') }], ['4', S.roe === 'free' ? 'Не стрелять без приказа' : 'Огонь по готовности', () => { S.roe = S.roe === 'free' ? 'hold' : 'free'; mateAck(S.roe === 'free' ? 'Огонь свободный.' : 'Огонь только по приказу.') }], ['5', 'Осколочную в точку', () => mateGren('frag')], ['6', 'Светошумовую в точку', () => mateGren('flash')], ['7', 'Газ в точку', () => mateGren('gas')], ['8', 'Зачистить помещение', () => { const m = S.mouse; for (const e of S.ents) if (e.team === 'op' && e !== S.player) { e.gx = m.x + rr(-60, 60); e.gy = m.y + rr(-60, 60) } S.order = 'go'; S.roe = 'free'; mateAck('Зачищаем!') }]];
  S.cmdItems = items; openOverlay('<div style="color:#8fd;font-weight:bold;margin-bottom:8px">ПРИКАЗЫ ОТРЯДУ (клавиши 1–8, Esc — закрыть)</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' + items.map((x, i) => `<div class="stc" data-i="${i}" style="padding:7px 10px;border:1px solid #46586a;border-radius:5px;cursor:pointer;background:rgba(40,60,80,.55)">${x[0]}. ${x[1]}</div>`).join('') + '</div>');
  document.getElementById('sty').querySelectorAll('.stc').forEach(el => el.onclick = () => runCmd(+el.dataset.i));
}
function runCmd(i) { const it = S.cmdItems[i]; if (!it) return; S.cmdOpen = 0; S.menuOpen = 0; closeOverlay(); it[2](); sfx('click') }
function mateAck(t) { const m = S.ents.filter(e => e.team === 'op' && e !== S.player && !e.dead); if (m.length) bark(pick(m), t, 2) }
function mateGren(type) { const m = S.ents.filter(e => e.team === 'op' && e !== S.player && !e.dead && (e.gr?.[type] ?? 0) > 0); if (!m.length) { mateAck('Нет таких гранат.'); return } const e = m[0]; e.gr[type]--; throwGren(e, type, S.mouse.x, S.mouse.y); bark(e, { frag: 'Граната!', flash: 'Флэшка!', gas: 'Газ пошёл!' }[type], 2) }
const CIVORD = [['Лечь на пол!', c => { c.cower = 1; c.ordered = 1; c.panic = 99; bark(c, 'Н-не стреляйте!') }], ['Идите к выходу!', c => { if (c.disg && !c.revealed) { c.nerv = (c.nerv || 0) + 1 } c.cower = 0; c.ordered = 0; const ex = S.exits.reduce((b, p) => hyp(p.x - c.x, p.y - c.y) < hyp(b.x - c.x, b.y - c.y) ? p : b); c.goal = { x: ex.x, y: ex.y, exit: 1 }; bark(c, 'Иду, иду!') }], ['Руки покажи!', c => { c.hands = 5; c.cmdHands = 1; c.cower = 0; bark(c, c.disg && !c.revealed ? '...' : 'Я ничего не делал!') }]];
function civOrder(c) { S.menuOpen = 1; S.civ = c; openOverlay('<div style="color:#8fd;font-weight:bold;margin-bottom:8px">Приказ гражданскому</div>' + CIVORD.map((x, i) => `<div class="stc" data-i="${i}" style="padding:7px 10px;margin:4px 0;border:1px solid #46586a;border-radius:5px;cursor:pointer;background:rgba(40,60,80,.55)">${i + 1}. ${x[0]}</div>`).join('') + '<div style="color:#789;font-size:12px;margin-top:6px">Esc — отмена. Свободный разговор в сюжетном режиме отключён.</div>'); document.getElementById('sty').querySelectorAll('.stc').forEach(el => el.onclick = () => runCiv(+el.dataset.i)) }
function runCiv(i) { const o = CIVORD[i]; if (!o || !S.civ) return; S.menuOpen = 0; closeOverlay(); o[1](S.civ); S.civ = null; sfx('click') }
function interact() {
  const it = nearestInteract(); const pl = S.player;
  if (S.carrying) { S.carrying = 0; S.cap.x = pl.x + Math.cos(pl.a) * 30; S.cap.y = pl.y + Math.sin(pl.a) * 30; S.cap.down = 1; return }
  if (!it) return; sfx('click');
  if (it.k === 'carry') { S.carrying = 1; bark(S.cap, 'Держи крепче, Фантом...', 2); return }
  if (it.k === 'revive') { if (S.med <= 0) { sub('Фантом', 'Аптечек нет — нужен медик.', '#ffe08a'); return } S.med--; const m = it.e; m.down = 0; m.bleed = 0; m.hp = 45; S.flags.saved = (S.flags.saved || 0) + 1; bark(m, 'Спасибо, Фантом.', 2.5); return }
  if (it.k === 'talk') { if (it.e.onTalk) it.e.onTalk(it.e, S); return }
  if (it.k === 'order') return civOrder(it.e);
  if (it.k === 'obj') { it.o.done = 1; it.o.fn(S) }
}
let hooked = false;
function hook() {
  if (hooked) return; hooked = true;
  addEventListener('keydown', e => {
    if (!S || !Story.active) return; const c = e.code; const k = e.key;
    if (c === 'Space' || c === 'Enter') { if (S.dialog && (!S.dialog.choices || !S.dialog.choices.length)) { choose(-1); e.preventDefault(); return } }
    if (S.dialog && S.dialog.choices && c.startsWith('Digit')) { const i = +c.slice(5) - 1; if (i >= 0 && i < S.dialog.choices.length) { choose(i); e.preventDefault() } return }
    if (S.cmdOpen) { if (c === 'Escape') { S.cmdOpen = 0; S.menuOpen = 0; closeOverlay(); return } if (c.startsWith('Digit')) { runCmd(+c.slice(5) - 1); e.preventDefault() } return }
    if (S.civ) { if (c === 'Escape') { S.civ = null; S.menuOpen = 0; closeOverlay(); return } if (c.startsWith('Digit')) { runCiv(+c.slice(5) - 1); e.preventDefault() } return }
    if (S.dialog || S.cut) return;
    if (c === 'Escape') { S.paused = !S.paused; if (S.paused) openOverlay('<div style="text-align:center"><div style="font-size:20px;margin-bottom:10px">ПАУЗА</div><div class="stc" id="stres" style="padding:8px;border:1px solid #46586a;cursor:pointer;margin:4px 0">Продолжить</div><div class="stc" id="stqt" style="padding:8px;border:1px solid #46586a;cursor:pointer;margin:4px 0">Выйти в меню</div></div>'), document.getElementById('stres').onclick = () => { S.paused = false; closeOverlay() }, document.getElementById('stqt').onclick = () => { closeOverlay(); Story.stop() }; else closeOverlay(); return }
    if (S.paused) return;
    if (c === 'KeyR') startReload(S.player); else if (c === 'KeyE') interact(); else if (c === 'KeyF') { S.flashlight = !S.flashlight; sfx('click') } else if (c === 'Digit1') switchW('famas'); else if (c === 'Digit2') switchW('m9'); else if (c === 'Digit3') S.grSel = 'frag'; else if (c === 'Digit4') S.grSel = 'flash'; else if (c === 'Digit5') S.grSel = 'gas'; else if (c === 'KeyQ') orderMenu(); else if (c === 'KeyB' && window.Gun?.eq.gl && Gun.gl > 0 && S.mouse) { Gun.gl--; const t = S.mouse; sfx(WP[S.player.w].snd, t.x, t.y); for (const e of S.ents) if (!e.dead && Math.hypot(e.x - t.x, e.y - t.y) < 80) hurt(e, 120, S.player, 'frag'); for (let i = 0; i < 25; i++) S.sparks.push({ x: t.x + rr(-60, 60), y: t.y + rr(-60, 60), t: .35 }); S.shake = 12; noiseEvent(t.x, t.y, 900, S.player) }
    else if (c === 'KeyC') S.crouch = !S.crouch; else if (c === 'KeyN') S.nv = !S.nv;
    else if (c === 'KeyH') { const p = S.player; if (S.med > 0 && (p.hp < p.mhp || p.bleed || p.down)) { S.med--; p.bleed = 0; if (p.down) { p.down = 0; p.hp = Math.max(p.hp, 35); sub('Фантом', 'Встаю...', '#bfe8ff') } p.hp = Math.min(p.mhp, p.hp + 60); sfx('click') } }
    else if (c === 'KeyG') { if (S.carrying || S.gr[S.grSel] <= 0) { if (!S.carrying) sub('Фантом', 'Гранаты этого типа закончились.', '#ffe08a'); return } S.gr[S.grSel]--; throwGren(S.player, S.grSel, S.mouse.x, S.mouse.y); sfx('click') }
    else if (c === 'KeyT') { const l = ['frag', 'flash', 'gas']; S.grSel = l[(l.indexOf(S.grSel) + 1) % 3] }
  });
}
function switchW(n) { const pl = S.player; if (pl.w === n || pl.rl > 0) return; S.mags[pl.w] = pl.mag; pl.w = n; pl.mag = S.mags[n] ?? WP[n].mag; pl.cd = .3; sfx('click') }
function failScreen() {
  S.failShown = 1; S.menuOpen = 1; openOverlay(`<div style="text-align:center"><div style="color:#f66;font-size:20px;margin-bottom:8px">МИССИЯ ПРОВАЛЕНА</div><div style="margin-bottom:12px">${S.fail}</div><div class="stc" id="strt" style="padding:8px;border:1px solid #46586a;cursor:pointer;margin:4px 0">Повторить с контрольной точки</div><div class="stc" id="stqt" style="padding:8px;border:1px solid #46586a;cursor:pointer;margin:4px 0">Выйти в меню</div></div>`);
  document.getElementById('strt').onclick = () => { closeOverlay(); Story.retry() }; document.getElementById('stqt').onclick = () => { closeOverlay(); Story.stop() };
}

// ---------- запуск ----------
function newState() {
  return { med: 3, ents: [], time: 0, subs: [], blood: [], tracers: [], sparks: [], booms: [], parts: [], gren: [], gas: [], scorch: [], objects: [], exits: [], flags: {}, kills: 0, civKilled: 0, civDead: 0, evac: 0, cam: { x: 0, y: 0 }, z: 1, shake: 0, fade: 0, flashlight: true, order: 'follow', roe: 'free', grSel: 'frag', gr: { frag: 2, flash: 2, gas: 3 }, ammo: { famas: 100, m9: 45 }, mags: {}, diff: 1, mateBark: 0, mouse: { x: 0, y: 0 } };
}
Story.newState = newState;
Story.ui = hide => { const b = document.getElementById('mwf-bar'); if (b) b.style.display = hide ? 'none' : '' };
Story.begin = function (missionIdx, section, flags) {
  const M = Story.missions[missionIdx]; if (!M) return;
  const keep = flags || (S ? S.flags : {}); mk = (M.map || buildMap)(buildMap); renderStatic(mk); S = newState(); S.flags = Object.assign({}, keep); S.missionIdx = missionIdx; S.section = section || 0; S.map = mk;
  M.setup(S, Story, section || 0);
  hook(); Story.ui(1); Story.active = 1; st = 'story'; pn.style.display = 'none';
  S.cam.x = S.player.x; S.cam.y = S.player.y; S.fade = 1.2; S.fadeDir = -1;
};
Story.api = { mkE, addE, hurt, kill, bark, sub, reveal, explode, throwGren, los, blocked, WP, rr, pick, stepTo, dist, fireWeapon, startReload };
Story.retry = function () { const f = S.flags; Story.begin(S.missionIdx, S.checkpoint || 0, f) };
Story.stop = function () { Story.active = 0; Story.ui(0); closeOverlay(); if (Story.music) Story.music.stop(); st = 'menu'; S = null; menu() };
Story.frame = function (t) {
  const dt0 = Math.min(.05, Math.max(0, ((t || 0) - (Story.last || t || 0)) / 1000)); Story.last = t;
  if (Story.cutscene && Story.cutscene.active) { Story.cutscene.frame(dt0); return }
  if (!S) return; const dt = dt0;
  if (S.fade > 0 && S.fadeDir < 0) { S.fade -= dt * .9; if (S.fade < 0) S.fade = 0 }
  if (!S.paused && !S.dialog && !S.menuOpen) update(dt); else { S.sinceHurt = S.sinceHurt || 0; if (S.pix > 1) S.pix = Math.max(1, S.pix - dt * 7) }
  if (!S.paused) { const it = nearestInteract(); S.prompt = S.carrying ? 'E — опустить капитана' : it ? it.txt : '' }
  render();
  if (S.pix > 1) pixelate(S.pix);
};
let pxC = null;
function pixelate(k) { const w = cvW(), h = cvH(), tw = Math.max(2, w / k | 0), th = Math.max(2, h / k | 0); if (!pxC) pxC = document.createElement('canvas'); pxC.width = tw; pxC.height = th; const x = pxC.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(cv, 0, 0, w, h, 0, 0, tw, th); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(pxC, 0, 0, tw, th, 0, 0, w, h) }
Story.core = { update, render, hurt, WP };
// подключение к основному циклу игры
(function patchLoop() {
  if (typeof window.loop !== 'function') { setTimeout(patchLoop, 50); return }
  if (window.loop.__story) return; const orig = window.loop;
  const wrapped = function (t) { if (Story.active || (Story.cutscene && Story.cutscene.active)) { requestAnimationFrame(wrapped); try { Story.frame(t) } catch (e) { console.error('story', e); Story.err = e } return } return orig(t) };
  wrapped.__story = 1; window.loop = wrapped;
})();
})();
