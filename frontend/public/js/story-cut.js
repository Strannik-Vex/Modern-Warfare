// СЮЖЕТНЫЙ РЕЖИМ — вступительный ролик (пиксельная графика + процедурный звук и саундтрек).
(() => {
'use strict';
const Story = window.Story = window.Story || {};
const PW = 384, PH = 216, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
let seed = 7; const rs = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // детерминированный шум для «кино»
const px = document.createElement('canvas'); px.width = PW; px.height = PH; const p = px.getContext('2d');

// ---------- звук ----------
let AC = null, NB = null, master = null, mus = null;
function audio() { const a = Story.audio(); AC = a.AC; NB = a.NBUF; if (AC && !master) { master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination) } return AC }
const out = () => master || AC.destination;
function nz(t, dur, f, q, vol, type, f2) { if (!AC) return; try { const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = NB; s.loop = true; fl.type = type || 'bandpass'; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q || 1; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(fl); fl.connect(g); g.connect(out()); s.start(t); s.stop(t + dur + .02) } catch (e) { } }
function tn(t, dur, f0, f1, vol, type) { if (!AC) return; try { const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(out()); o.start(t); o.stop(t + dur + .02) } catch (e) { } }
// саундтрек: нервный бас + пульс + тёмный пэд; интенсивность растёт
const music = Story.music = {
  on: 0, step: 0, timer: 0, level: 0, pad: null,
  start(level) {
    if (!audio()) return; this.level = level ?? 1; if (this.on) return; this.on = 1; this.step = 0;
    const bpm = 104, sp = 60 / bpm / 2, root = [41.2, 41.2, 49, 41.2, 36.7, 36.7, 43.65, 46.2]; this.next = AC.currentTime + .05;
    // пэд
    try { this.pad = [0, 1, 2].map(i => { const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = [82.4, 123.5, 164.8][i] * (1 + (i - 1) * .004); f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(out()); o.start(); return { o, g } }) } catch (e) { }
    const tick = () => {
      if (!this.on) return; while (this.next < AC.currentTime + .25) {
        const i = this.step++, t = this.next, L = this.level; this.next += sp;
        if (L >= 1) { tn(t, sp * 1.6, root[(i >> 1) % 8] * (i % 4 === 3 ? 2 : 1), root[(i >> 1) % 8] * .98, .17, 'sawtooth'); if (i % 4 === 0) tn(t, .22, 120, 40, .32, 'sine') }
        if (L >= 2) { nz(t, .04, 7000, 2, .05 + (i % 2) * .03, 'highpass'); if (i % 8 === 4) { nz(t, .16, 1800, .9, .1) } }
        if (L >= 3 && i % 2 === 0) { const arp = [164.8, 196, 246.9, 196, 329.6, 246.9, 196, 164.8][(i >> 1) % 8]; tn(t, sp * 1.8, arp, arp, .035, 'square') }
      }
      this.timer = setTimeout(tick, 60);
    }; tick();
  },
  setLevel(l) { this.level = l; if (this.pad) this.pad.forEach((n, i) => n.g.gain.setTargetAtTime(l >= 2 ? .018 + .008 * (l - 2) : 0, AC.currentTime, .6)) },
  stop() { this.on = 0; clearTimeout(this.timer); if (this.pad) { this.pad.forEach(n => { try { n.g.gain.setTargetAtTime(0, AC.currentTime, .3); n.o.stop(AC.currentTime + 1.5) } catch (e) { } }); this.pad = null } }
};

// ---------- пиксельные рисовалки ----------
const R = (x, y, w, h, c) => { p.fillStyle = c; p.fillRect(x | 0, y | 0, w | 0, h | 0) };
function person(x, y, col, dir, ph, o) {
  o = o || {}; const s = o.s || 1; p.save(); p.translate(x | 0, y | 0); p.scale(dir * s, s);
  const w = Math.sin(ph) * 2;
  if (o.helm) {
    p.fillStyle = 'rgba(0,0,0,.35)'; p.fillRect(-6, -1, 12, 2);
    R(-3 + w, -5, 3, 5, '#06070c'); R(0 - w, -5, 3, 5, '#06070c');
    R(-4, -13, 9, 8, '#141c52'); R(-6, -13, 2, 7, '#141c52'); R(5, -13, 2, 7, '#141c52'); R(-6, -7, 2, 2, '#08080a'); R(5, -7, 2, 2, '#08080a');
    for (let i = -3; i < 4; i += 2.4) R(i, -8, 2, 3, '#05060a'); R(-5, -16, 1, 4, '#05060a'); R(0, -12, 1, 1, '#d22');
    R(-2, -18, 5, 5, '#e8c39a'); R(-2, -15, 5, 3, '#3a2a10'); R(-1, -17, 1, 1, '#4ad'); R(1, -17, 1, 1, '#4ad'); R(-3, -20, 7, 3, '#0f1546'); R(-2, -21, 5, 1, '#0f1546');
    p.save(); p.scale(dir, 1); p.fillStyle = '#fff'; p.font = 'bold 3px monospace'; p.textAlign = 'center'; p.fillText('GIGN', 0, -9); p.restore();
    if (o.gun) { R(2, -10, 9, 2, '#111'); R(5, -8, 2, 3, '#111') } p.restore(); return;
  }
  R(-1 + w, -4, 2, 4, o.pants || '#2a2f3a'); R(0 - w, -4, 2, 4, o.pants || '#2a2f3a'); R(-2, -10, 5, 7, col); R(-3, -9, 1, 5, col); R(3, -9, 1, 5, col);
  R(-1, -14, 3, 4, o.skin || '#d8a888'); R(-1, -14, 3, 1, o.hair || '#3a2a1a');
  if (o.mask) R(-1, -14, 3, 3, '#111'); if (o.helm) { R(-2, -15, 5, 3, '#111c28'); R(-1, -14, 4, 1, '#1b2a3a') } if (o.bag) R(3, -6, 3, 4, o.bag);
  if (o.gun) { R(2, -8, 7, 2, '#111'); if (o.sil) R(8, -8, 4, 2, '#0a0a0a') } p.restore();
}
function txt(s, x, y, c, size, al) { p.font = (size || 8) + 'px "Courier New",monospace'; p.textAlign = al || 'left'; p.fillStyle = c || '#fff'; p.fillText(s, x | 0, y | 0) }
function bars() { R(0, 0, PW, 16, '#000'); R(0, PH - 16, PW, 16, '#000') }
function caption(t, s, e, al) { if (t < s || t > e) return; if (String(al).includes('«')) window.Voice?.say(al); const a = clamp(Math.min(t - s, e - t) * 4, 0, 1); p.globalAlpha = a; txt(al, 14, PH - 22, '#e8dfb8', 9); p.globalAlpha = 1 }
function noiseFx(a, lines) { p.globalAlpha = a; for (let i = 0; i < (lines || 120); i++) { const g = (rs() * 255) | 0; R(rs() * PW, rs() * PH, 2 + rs() * 24, 1, `rgb(${g},${g},${g})`) } p.globalAlpha = 1 }
function scan(a) { p.globalAlpha = a; for (let y = 0; y < PH; y += 2) R(0, y, PW, 1, '#000'); p.globalAlpha = 1 }
function vign(a) { const g = p.createRadialGradient(PW / 2, PH / 2, PH * .3, PW / 2, PH / 2, PW * .65); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); p.fillStyle = g; p.fillRect(0, 0, PW, PH) }

// ---------- сцены ----------
const civs = Array.from({ length: 46 }, (_, i) => ({ x: rs() * 640, y: 150 + rs() * 24, v: (rs() < .5 ? -1 : 1) * (8 + rs() * 14), col: ['#3a6ea5', '#a53a3a', '#4a8a4a', '#c9a23a', '#7a4aa5', '#ddd', '#333', '#d07a3a'][i % 8], bag: rs() < .5 ? ['#7a3030', '#2f4f7a', '#444'][i % 3] : null, ph: rs() * 6, hair: ['#2a1d14', '#6a4a22', '#caa860', '#111'][i % 4] }));
function sceneExterior(t) { // 0..4.6
  const sky = p.createLinearGradient(0, 0, 0, PH); sky.addColorStop(0, '#6aa8dc'); sky.addColorStop(.7, '#cfe4f2'); sky.addColorStop(1, '#e8eef0'); p.fillStyle = sky; p.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 5; i++) { const cx = (i * 90 + t * 3) % 440 - 40; R(cx, 28 + i * 9, 54, 7, 'rgba(255,255,255,.85)'); R(cx + 10, 22 + i * 9, 34, 7, 'rgba(255,255,255,.9)') }
  R(0, 140, PW, 6, '#5f7f4a'); R(0, 146, PW, 70, '#5b5e62'); R(0, 150, PW, 2, '#d8c23a'); for (let x = 0; x < PW; x += 28) R(x, 176, 14, 2, '#ddd');
  // терминал
  R(150, 108, 234, 38, '#9aa7b3'); R(150, 104, 234, 5, '#4a5560'); for (let x = 156; x < 380; x += 12) R(x, 114, 8, 24, '#5a86a8'); R(150, 138, 234, 8, '#7d8b98');
  R(300, 70, 22, 38, '#8a97a3'); R(296, 62, 30, 10, '#5d8aa8'); R(310, 48, 2, 14, '#aaa');
  // самолёт взлетает
  const u = clamp(t / 4.4, 0, 1), x = lerp(-80, PW + 120, Math.pow(u, 1.5)), y = 170 - Math.max(0, u - .38) * 150, rot = -Math.max(0, u - .38) * .55;
  p.save(); p.translate(x, y); p.rotate(rot); R(-46, -9, 92, 14, '#f2f4f6'); R(-46, -2, 92, 2, '#1f4e92'); R(38, -9, 8, 4, '#c8d0d8'); p.fillStyle = '#f2f4f6'; p.beginPath(); p.moveTo(-46, -9); p.lineTo(-58, -34); p.lineTo(-46, -34); p.lineTo(-30, -9); p.fill(); R(-58, -34, 12, 3, '#1f4e92'); R(-8, 4, 34, 3, '#aab'); R(2, 6, 14, 5, '#8a929a'); R(30, -7, 10, 4, '#223344'); if (u < .4) { R(-24, 8, 3, 6, '#222'); R(14, 8, 3, 6, '#222') } p.restore();
  if (u < .5) { p.globalAlpha = .35; R(x - 90, 168, 60, 6, '#ddd'); p.globalAlpha = 1 }
  caption(t, .4, 4.2, 'ПАРИЖ · МЕЖДУНАРОДНЫЙ АЭРОПОРТ · 14:31');
}
function sceneHall(t) { // 0..5.2
  const cam = lerp(0, 250, ease(clamp(t / 5, 0, 1)));
  p.fillStyle = '#9aa4ae'; p.fillRect(0, 0, PW, PH); R(0, 0, PW, 40, '#d9dde1'); for (let x = -((cam * .6) % 60); x < PW; x += 60) { R(x, 20, 40, 4, '#fff'); R(x + 4, 26, 32, 1, '#cde') }
  R(0, 40, PW, 70, '#a9c6dc'); for (let x = -(cam % 48); x < PW; x += 48) { R(x, 40, 2, 70, '#6a7f90'); R(x + 6, 90, 36, 18, '#c8d8e4') } // окна
  R(0, 110, PW, 106, '#7d8791'); for (let x = -(cam % 40); x < PW; x += 40) R(x, 110, 1, 106, '#707a84'); R(0, 110, PW, 3, '#566')
  for (let i = 0; i < 6; i++) { const x = i * 150 - cam * 1.1; R(x, 124, 70, 24, '#5b4a38'); R(x + 3, 120, 64, 5, '#c9b99a'); R(x + 10, 112, 18, 10, '#1b2a3a'); R(x + 40, 112, 18, 10, '#1b2a3a') } // стойки
  R(0, 150, PW, 4, 'rgba(0,0,0,.12)');
  for (const c of civs) { const cx = ((c.x + c.v * t - cam * 1.15) % 700 + 700) % 700 - 100; if (cx > -10 && cx < PW + 10) person(cx, c.y + 30, c.col, c.v > 0 ? 1 : -1, c.ph + t * 6, { bag: c.bag, hair: c.hair }) }
  // дверь охраны справа
  const dx = 560 - cam * 1.1; R(dx, 108, 40, 60, '#2a2f36'); R(dx + 3, 112, 34, 54, '#161a1f'); txt('ОХРАНА', dx + 20, 106, '#c33', 7, 'center');
  R(0, 0, PW, 3, '#333'); vign(.4); caption(t, .3, 4.8, 'В ТЕРМИНАЛЕ — ТЫСЯЧИ ПАССАЖИРОВ');
}
let G1s = null;
// кровь охранника: брызги от попадания, рана и лужа остаются до конца сцены
function gore1(t, gx, gy) {
  if (!G1s || t < G1s.lt - .5) G1s = Object.assign(Gore.scene({ pixel: 1, k: .17, ground: 190 }), { lt: t, shot: 0 });
  const dt = t - G1s.lt; G1s.lt = t; if (dt > 0 && dt < .25) G1s.update(dt);
  if (!G1s.shot && t > 4.1) { G1s.shot = 1; G1s.spray(gx + 2, gy - 9, Math.PI + .15, 1.1, 34, .8); G1s.spray(gx, gy - 9, -Math.PI / 2, .6, 10, .9); G1s.wound('g', 0, -8, 1.6); G1s.pool(gx + 18, 188, 15) }
  return G1s;
}
function sceneSecurity(t) { // 0..9.2
  p.fillStyle = '#10151b'; p.fillRect(0, 0, PW, PH); R(0, 150, PW, 66, '#1c222a'); R(0, 0, PW, 20, '#0b0e12');
  for (let i = 0; i < 8; i++) { const x = 30 + (i % 4) * 66, y = 28 + (i >> 2) * 44, f = Math.floor(t * 6 + i) % 3; R(x, y, 58, 38, '#05080b'); R(x + 3, y + 3, 52, 32, ['#17334a', '#1d3a28', '#2a2a3a'][(i + f) % 3]); for (let j = 0; j < 4; j++) R(x + 6 + ((j * 13 + t * 20) % 40), y + 6 + j * 7, 8, 3, 'rgba(255,255,255,.35)'); }
  R(60, 150, 250, 16, '#2e353d'); R(60, 166, 6, 40, '#2a3036'); R(300, 166, 6, 40, '#2a3036'); R(150, 144, 40, 6, '#10161c'); R(158, 146, 24, 2, '#3a4a5a'); // стол и клавиатура
  // охранник
  const shot = t > 4.1; let gx = 128, gy = 150; const G1 = gore1(t, gx, gy); if (!shot) { person(gx, gy, '#2f4157', 1, 0, { hair: '#222' }); R(gx - 4, gy - 22, 10, 8, '#c9b99a'); R(gx - 3, gy - 6, 4, 6, '#2a2f3a'); const cup = t < 3.4; if (cup) R(gx + 4, gy - 11, 3, 3, '#ddd') }
  else { const k = clamp((t - 4.1) * 1.8, 0, 1); p.save(); p.translate(gx + k * 14, gy + k * 38); p.rotate(k * 1.55); R(-2, -10, 5, 7, '#2f4157'); R(-1, -14, 3, 4, '#d8a888'); R(-2, -4, 2, 4, '#2a2f3a'); R(0, -4, 2, 4, '#2a2f3a'); Gore.drawWounds(p, G1.W.g, G1.t, true); p.restore(); if (k > .5) { p.globalAlpha = clamp((t - 4.6) * .5, 0, .8); R(gx + 6, 186, 26, 5, '#7a1111'); R(gx + 24, 188, 14, 3, '#5a0c0c'); p.globalAlpha = 1 } }
  G1.draw(p);
  // боевики
  const m1x = lerp(420, 230, ease(clamp(t / 3.2, 0, 1))); const m2x = lerp(450, 240 - 28, ease(clamp((t - .4) / 3.2, 0, 1)));
  const aim = t > 3.3 && t < 5.2;
  person(m1x, 160, '#1a1a1a', -1, t * 8, { mask: 1, pants: '#111', gun: aim, sil: aim, skin: '#555' });
  if (t < 5.5) person(m2x, 162, '#222', -1, t < 3.6 ? t * 8 : 0, { mask: 1, pants: '#111' });
  if (t >= 4.0 && t < 4.14) { R(m1x - 24, 148, 8, 3, '#ffd070'); R(m1x - 20, 149, 14, 1, '#fff') }
  if (t >= 5.5) { const sx = 200; person(sx, 164, '#222', 1, 0, { mask: 1, pants: '#111' }); R(sx - 10, 150, 14, 14, '#111'); } // сел за клавиатуру
  if (t >= 6) { const n = Math.floor((t - 6) * 11); for (let i = 0; i < Math.min(n, 18); i++) R(153 + (i * 7) % 28, 146 + (i % 3), 2, 1, '#fff') }
  if (t >= 6.5) { R(100, 60, 190, 64, '#04110a'); txt('> ОТКЛЮЧЕНИЕ КАМЕР: ТЕРМИНАЛ 2', 108, 76, '#3f6', 8); if (t > 7.4) txt('> ДОСТУП ЗАБЛОКИРОВАН', 108, 90, '#3f6', 8); if (t > 8.2) txt('> ВЫПОЛНЕНО', 108, 104, '#fe5', 8) }
  const flick = (Math.sin(t * 40) > .9) ? .12 : 0; p.fillStyle = `rgba(0,0,0,${flick})`; p.fillRect(0, 0, PW, PH); vign(.55);
}
function sceneCam(t) { // 0..7.2
  p.fillStyle = '#1b2a1f'; p.fillRect(0, 0, PW, PH); const alive = t < 3.6;
  if (alive) {
    p.fillStyle = '#4a5a50'; p.fillRect(0, 0, PW, PH); // вид сверху из угла
    p.fillStyle = '#5f6f66'; for (let i = 0; i < 6; i++) p.fillRect(20 + i * 62, 40, 40, 150); for (let i = 0; i < 40; i++) { const x = (i * 53 + t * (i % 2 ? 14 : -11)) % 380, y = 30 + (i * 37) % 170; R((x + 380) % 380, y, 4, 4, ['#bbb', '#a44', '#4a4', '#aa4'][i % 4]); R((x + 380) % 380, y + 3, 4, 3, '#333') }
    noiseFx(.12, 80); if (t > 2.6) { const g = Math.min(1, (t - 2.6)); noiseFx(g * .7, 260); if (rs() < g * .6) R(0, rs() * PH, PW, 3 + rs() * 8, `rgba(255,255,255,${.3 + rs() * .4})`); p.globalAlpha = g * .3; R(0, (t * 300) % PH, PW, 20, '#fff'); p.globalAlpha = 1 }
    scan(.28); R(0, 0, PW, 12, 'rgba(0,0,0,.55)'); txt('CAM 07 · ТЕРМИНАЛ 2 · ЗАЛ B', 8, 9, '#fff', 8); const s = 7 + Math.floor(t); txt('14:32:' + String(s).padStart(2, '0'), PW - 8, 9, '#fff', 8, 'right'); if (Math.floor(t * 2) % 2) { p.fillStyle = '#e22'; p.beginPath(); p.arc(PW - 68, 6, 3, 0, TAU); p.fill() } vign(.5);
  } else if (t < 4.4) { R(0, 0, PW, PH, '#000'); if (rs() < .5) noiseFx(.5, 30) } else {
    R(0, 0, PW, PH, '#000'); const k = clamp((t - 4.4) * 3, 0, 1); p.globalAlpha = k; // значок паузы как на видео
    p.fillStyle = 'rgba(255,255,255,.92)'; p.fillRect(PW / 2 - 17, PH / 2 - 24, 12, 48); p.fillRect(PW / 2 + 5, PH / 2 - 24, 12, 48);
    R(20, PH - 40, PW - 40, 3, '#444'); R(20, PH - 40, (PW - 40) * .93, 3, '#e22'); p.fillStyle = '#e22'; p.beginPath(); p.arc(20 + (PW - 40) * .93, PH - 38.5, 4, 0, TAU); p.fill(); txt('0:14 / 0:15', 20, PH - 46, '#aaa', 8); txt('❚❚', 20, 30, '#aaa', 10); p.globalAlpha = 1
  }
}
const cops = Array.from({ length: 7 }, (_, i) => ({ x: 26 + i * 44, ph: i, col: i < 5 ? '#4a6fa5' : '#10151b' }));
function sceneBase(t) { // 0..10.4
  p.fillStyle = '#b9b4a2'; p.fillRect(0, 0, PW, PH); R(0, 0, PW, 120, '#c9c5b3'); R(0, 150, PW, 66, '#6d6a60'); R(0, 146, PW, 5, '#4d4a43');
  for (let x = 0; x < PW; x += 64) { R(x + 8, 26, 40, 36, '#7fa6c2'); R(x + 8, 26, 40, 3, '#4a6a82') }
  // кофемашина и стол
  R(330, 100, 34, 50, '#2f343a'); R(336, 108, 22, 14, '#9ad'); R(344, 130, 6, 10, '#ddd'); R(20, 138, 150, 8, '#5c4631'); R(20, 146, 5, 24, '#41311f'); R(165, 146, 5, 24, '#41311f');
  // экран с кадром паузы
  R(210, 34, 100, 58, '#000'); R(212, 36, 96, 54, '#05070a'); R(254, 52, 5, 22, '#fff'); R(264, 52, 5, 22, '#fff'); txt('CAM 07 · СИГНАЛ ПОТЕРЯН', 260, 86, '#c55', 6, 'center');
  const go = clamp((t - 4.8) / 3, 0, 1), alert = t > 3.4;
  for (let i = 0; i < 7; i++) {
    const c = cops[i], isOp = i >= 5; let x = c.x, y = 152 + (i % 3) * 5, dir = i % 2 ? -1 : 1, ph = 0;
    if (isOp) { x = 236 + (i - 5) * 22; dir = -1; if (go > 0) { x += go * 220 * (1 + (i - 5) * .12); dir = 1; ph = t * 9 } }
    else if (alert && t > 5.2 && i < 3) { x -= (t - 5.2) * 16 }
    person(x, y, c.col, dir, ph + (isOp ? 0 : Math.sin(t * 1.5 + i) * .2), { helm: isOp, pants: isOp ? '#10151b' : '#26303f' });
    if (!isOp) { const cup = (Math.floor(t * .7 + i) % 3) !== 0; if (cup) R(x + dir * 4, y - 9, 3, 3, '#e8e8e8') } else { if (go <= 0) R(x - 1, y - 8, 7, 3, '#111') }
    if (!isOp && t > 1 && t < 3.3 && (i + Math.floor(t * 2)) % 4 === 0) { R(x - 6, y - 26, 20, 9, '#fff'); txt('...', x + 4, y - 19, '#222', 8, 'center') }
  }
  if (go > .3) { R(0, 0, PW, PH, `rgba(10,15,30,${go * .35})`) } vign(.35 + go * .2);
  caption(t, .3, 3.2, 'ЦЕНТР СПЕЦНАЗА GIGN · 14:41'); if (t > 3.4 && t < 6) { p.globalAlpha = clamp((t - 3.4) * 3, 0, 1) * clamp((6 - t) * 3, 0, 1); txt('— Они вырубили камеры. Весь терминал — вслепую.', 14, PH - 22, '#ffe08a', 9); p.globalAlpha = 1 } if (t > 6.2 && t < 9.8) { p.globalAlpha = clamp((t - 6.2) * 3, 0, 1) * clamp((9.8 - t) * 3, 0, 1); txt('— Группа «Фантом», на борт. Без шума.', 14, PH - 22, '#ffe08a', 9); p.globalAlpha = 1 }
}
const dust = []; let dustT = 0;
function sceneHeli(t, dt) { // 0..12
  p.fillStyle = '#c9b88f'; p.fillRect(0, 0, PW, PH); for (let i = 0; i < 160; i++) { const x = (i * 97) % PW, y = (i * 53) % PH; R(x, y, 2 + i % 3, 1, i % 2 ? '#bda97b' : '#d6c79f') } for (let x = 0; x < PW; x += 48) R(x, 0, 1, PH, 'rgba(100,90,60,.25)'); for (let y = 0; y < PH; y += 48) R(0, y, PW, 1, 'rgba(100,90,60,.25)');
  const cx = 250, cy = 112; p.strokeStyle = '#d9d2b8'; p.lineWidth = 3; p.beginPath(); p.arc(cx, cy, 62, 0, TAU); p.stroke(); R(cx - 12, cy - 20, 5, 40, '#d9d2b8'); R(cx + 7, cy - 20, 5, 40, '#d9d2b8'); R(cx - 12, cy - 3, 24, 5, '#d9d2b8');
  const lift = clamp((t - 9.6) / 2.4, 0, 1), sc = 1 + lift * .6, spin = Math.min(1, t / 1.5);
  // тень
  p.save(); p.translate(cx + lift * 18, cy + lift * 24); p.scale(sc, sc); p.globalAlpha = .22; p.fillStyle = '#000'; p.beginPath(); p.ellipse(0, 0, 44, 11, 0, 0, TAU); p.fill(); R(20, -2, 52, 4, '#000'); p.globalAlpha = 1; p.restore();
  // пыль (песочно-коричневые полупрозрачные облачка)
  dustT += dt * (60 + spin * 90); while (dustT > 1) { dustT -= 1; const a = rs() * TAU, r0 = 36 + rs() * 24; dust.push({ x: cx + Math.cos(a) * r0, y: cy + Math.sin(a) * r0, vx: Math.cos(a) * (22 + rs() * 60) - Math.sin(a) * 18, vy: Math.sin(a) * (22 + rs() * 60) + Math.cos(a) * 18, r: 5 + rs() * 7, g: 12 + rs() * 22, life: 0, max: 1.6 + rs() * 1.6, c: [[196, 166, 120], [176, 140, 96], [210, 186, 140]][(rs() * 3) | 0] }) }
  for (let i = dust.length - 1; i >= 0; i--) { const d = dust[i]; d.life += dt; if (d.life > d.max) { dust.splice(i, 1); continue } d.x += d.vx * dt; d.y += d.vy * dt; d.r += d.g * dt }
  for (const d of dust) { const k = d.life / d.max; p.globalAlpha = Math.sin(k * Math.PI) * .34; p.fillStyle = `rgb(${d.c[0]},${d.c[1]},${d.c[2]})`; p.beginPath(); p.arc(d.x, d.y, d.r, 0, TAU); p.fill() } p.globalAlpha = 1;
  // отряд
  const ops = [0, 1, 2, 3, 4].map(i => ({ x: -30 - i * 18 + clamp(t - .6 - i * .25, 0, 4) * 60, y: 188 - i * 6 }));
  const tx = cx - 12, ty = cy + 40; let bag = null;
  ops.forEach((o, i) => { let x = o.x, y = o.y; const run = clamp((t - .6 - i * .25) / 3.6, 0, 1); x = lerp(-30 - i * 18, tx - 40 + i * 12, ease(run)); y = lerp(188 - i * 6, ty + 20 + i * 3, ease(run)); if (t > 6 + i * .5) { const k = clamp((t - 6 - i * .5) / .9, 0, 1); x = lerp(x, cx + 4, k); y = lerp(y, cy + 4, k) } o.x = x; o.y = y; o.vis = !(t > 6.9 + i * .5) });
  const trace = ops[1], thr = ops[0];
  if (t > 3.6 && t < 5.2) { const k = clamp((t - 3.6) / 1.2, 0, 1); bag = { x: lerp(thr.x, trace.x, k), y: lerp(thr.y, trace.y, k) - Math.sin(k * Math.PI) * 22 } }
  if (t >= 5.2 && t < 6.2) bag = { x: trace.x + 6, y: trace.y - 6 };
  ops.forEach((o, i) => { if (!o.vis) return; p.save(); p.translate(o.x, o.y); p.scale(1.25, 1.25); const mvg = t < 6.9 + i * .5; p.fillStyle = 'rgba(0,0,0,.25)'; p.beginPath(); p.ellipse(1, 2, 7, 4, 0, 0, TAU); p.fill(); R(-5, -4, 11, 8, '#111c28'); R(-3, -3, 4, 6, '#26323f'); p.fillStyle = '#0f1620'; p.beginPath(); p.arc(0, 0, 4, 0, TAU); p.fill(); R(3, -6, 9, 2, '#14181c'); R(3, 4, 9, 2, '#14181c'); p.restore() });
  if (bag) { R(bag.x - 4, bag.y - 3, 9, 6, '#1d2420'); R(bag.x - 3, bag.y - 4, 7, 1, '#3a463e'); R(bag.x - 1, bag.y - 1, 3, 2, '#c9ced3') }
  // вертолёт сверху
  p.save(); p.translate(cx + lift * 10, cy + lift * 14); p.scale(sc, sc);
  R(-14, -14, 4, 28, '#6a7078'); R(-14, 11, 40, 3, '#555c64'); R(-14, -14, 40, 3, '#555c64');
  p.fillStyle = '#2f353b'; p.beginPath(); p.ellipse(0, 0, 30, 12, 0, 0, TAU); p.fill(); p.fillStyle = '#3c444b'; p.beginPath(); p.ellipse(-2, 0, 24, 8, 0, 0, TAU); p.fill(); R(24, -2, 54, 5, '#2a2f34'); R(70, -12, 3, 24, '#2a2f34'); R(-30, -3, 12, 6, '#8ab6d4'); R(-26, -2, 6, 4, '#cfe6f4'); R(-6, -13, 22, 2, '#1a1d20'); R(-6, 11, 22, 2, '#1a1d20');
  p.fillStyle = 'rgba(210,214,218,.11)'; p.beginPath(); p.arc(0, 0, 78, 0, TAU); p.fill(); p.strokeStyle = '#14171a'; p.lineWidth = 3; for (let b = 0; b < 4; b++) { const a = b * Math.PI / 2 + t * 40 * spin; p.beginPath(); p.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); p.lineTo(Math.cos(a) * 78, Math.sin(a) * 78); p.stroke() } p.fillStyle = '#333'; p.beginPath(); p.arc(0, 0, 4, 0, TAU); p.fill(); p.restore();
  vign(.32); caption(t, .3, 3.5, 'РЕАКТИВНАЯ ГРУППА «ФАНТОМ» — ВЫЛЕТ');
}
// ---------- карты ----------
const WORLD = {
  na: [[-168, 66], [-156, 71], [-125, 70], [-95, 74], [-82, 69], [-62, 60], [-56, 50], [-67, 44], [-76, 35], [-81, 25], [-97, 26], [-105, 20], [-95, 16], [-84, 10], [-78, 8], [-86, 14], [-105, 23], [-117, 32], [-125, 40], [-125, 49], [-140, 60], [-155, 58], [-165, 62]],
  gl: [[-73, 78], [-60, 83], [-30, 83], [-20, 75], [-22, 70], [-43, 60], [-52, 65], [-58, 76]],
  sa: [[-80, 9], [-72, 12], [-60, 10], [-50, 0], [-35, -6], [-39, -15], [-48, -26], [-58, -38], [-65, -45], [-70, -54], [-74, -50], [-72, -30], [-70, -18], [-80, -5]],
  eu: [[-10, 36], [-9, 43], [-1, 46], [-5, 48], [2, 51], [8, 54], [10, 58], [5, 62], [15, 69], [30, 71], [60, 69], [80, 73], [110, 77], [140, 72], [170, 70], [180, 66], [160, 60], [155, 50], [140, 45], [130, 35], [122, 30], [122, 22], [108, 18], [105, 10], [100, 2], [98, 10], [92, 20], [80, 10], [72, 20], [66, 25], [56, 26], [50, 30], [35, 28], [34, 35], [28, 37], [26, 40], [20, 40], [12, 44], [16, 38], [8, 44], [3, 43], [-5, 36]],
  af: [[-17, 21], [-10, 31], [10, 37], [32, 31], [35, 22], [43, 12], [51, 12], [40, -5], [40, -15], [33, -27], [20, -35], [12, -18], [9, -2], [8, 5], [-8, 4], [-17, 14]],
  au: [[114, -22], [122, -18], [131, -12], [142, -11], [146, -19], [153, -27], [150, -37], [140, -38], [130, -32], [115, -34]],
  uk: [[-5, 50], [1, 51], [2, 53], [-2, 56], [-4, 58], [-6, 56], [-3, 53]]
};
const FR = [[-4.8, 48.4], [-1.5, 49.7], [2.5, 51.0], [4.2, 49.9], [8.2, 49], [7.6, 47.6], [6, 46.2], [7.5, 43.8], [3, 42.5], [-1.7, 43.4], [-1.2, 46], [-2.2, 47.3]];
function hudFrame(label, sub, t) { p.strokeStyle = '#8fe0a8'; p.lineWidth = 1; const m = 20; for (const [x, y, dx, dy] of [[m, m + 8, 1, 1], [PW - m, m + 8, -1, 1], [m, PH - m - 8, 1, -1], [PW - m, PH - m - 8, -1, -1]]) { p.beginPath(); p.moveTo(x, y + dy * 14); p.lineTo(x, y); p.lineTo(x + dx * 14, y); p.stroke() } txt(label, m + 4, m + 20, '#8fe0a8', 9); txt(sub, PW - m - 4, PH - m - 12, '#8fe0a8', 8, 'right'); if (Math.floor(t * 2) % 2) txt('● REC', PW - m - 4, m + 20, '#e55', 8, 'right') }
function mapBase() { p.fillStyle = '#0a1b26'; p.fillRect(0, 0, PW, PH) }
function grat(px0, py0, k, step) { p.strokeStyle = 'rgba(100,200,160,.12)'; p.lineWidth = 1; for (let lo = -180; lo <= 180; lo += step) { const x = px0 + lo * k; p.beginPath(); p.moveTo(x, 0); p.lineTo(x, PH); p.stroke() } for (let la = -90; la <= 90; la += step) { const y = py0 - la * k; p.beginPath(); p.moveTo(0, y); p.lineTo(PW, y); p.stroke() } }
function drawPoly(pts, proj, fill, stroke) { p.beginPath(); pts.forEach(([lo, la], i) => { const [x, y] = proj(lo, la); i ? p.lineTo(x, y) : p.moveTo(x, y) }); p.closePath(); p.fillStyle = fill; p.fill(); p.strokeStyle = stroke; p.lineWidth = 1; p.stroke() }
function sceneWorld(t, T) { // карта мира → зум на Францию  (T=длительность)
  mapBase(); const u = ease(clamp(t / T, 0, 1)), k0 = PW / 360, lon0 = 2.35, lat0 = 48.85, kk = lerp(k0, 22, Math.pow(u, 1.6)), cx = lerp(0, lon0, Math.pow(u, 1.3)), cy = lerp(0, lat0, Math.pow(u, 1.3));
  const proj = (lo, la) => [PW / 2 + (lo - cx) * kk, PH / 2 - (la - cy) * kk]; grat(PW / 2 - cx * kk, PH / 2 + cy * kk, kk, kk > 8 ? 5 : 30);
  for (const key in WORLD) drawPoly(WORLD[key], proj, '#2c4a3d', '#7fd9a4'); const [fx, fy] = proj(2.35, 48.85);
  p.strokeStyle = '#ff5050'; p.lineWidth = 1; const rr0 = 8 + Math.sin(t * 6) * 2; p.beginPath(); p.arc(fx, fy, rr0, 0, TAU); p.moveTo(fx - 14, fy); p.lineTo(fx - 4, fy); p.moveTo(fx + 4, fy); p.lineTo(fx + 14, fy); p.moveTo(fx, fy - 14); p.lineTo(fx, fy - 4); p.moveTo(fx, fy + 4); p.lineTo(fx, fy + 14); p.stroke();
  txt('ЕВРОПА', ...proj(10, 56), '#9fd', 9); txt('АФРИКА', ...proj(15, 8), '#9fd', 9); scan(.2); hudFrame('ОПЕРАЦИЯ «ТИШИНА» · ТЕРМИНАЛ 2', 'ШИР 48.85 N · ДОЛ 2.35 E', t); vign(.6);
}
function sceneFrance(t, T) {
  mapBase(); const u = ease(clamp(t / T, 0, 1)), kk = lerp(24, 80, u), proj = (lo, la) => [PW / 2 + (lo - 2.6) * kk * .8, PH / 2 - (la - 47) * kk * .8 - lerp(0, 50, u)];
  grat(0, 0, 1, 99999); p.strokeStyle = 'rgba(100,200,160,.1)'; for (let lo = -6; lo <= 10; lo += 1) { const [x] = proj(lo, 0); p.beginPath(); p.moveTo(x, 0); p.lineTo(x, PH); p.stroke() } for (let la = 40; la <= 53; la += 1) { const [, y] = proj(0, la); p.beginPath(); p.moveTo(0, y); p.lineTo(PW, y); p.stroke() }
  drawPoly(FR, proj, '#34574a', '#9ff0bd'); drawPoly(WORLD.uk.map(([a, b]) => [a, b]), proj, '#233b33', '#4d8a6e'); const [x, y] = proj(2.35, 48.85); p.fillStyle = '#ff5050'; p.beginPath(); p.arc(x, y, 3 + Math.sin(t * 7), 0, TAU); p.fill(); p.strokeStyle = '#ff5050'; p.beginPath(); p.arc(x, y, 10 + (t * 20) % 12, 0, TAU); p.stroke(); txt('ФРАНЦИЯ', ...proj(2, 46), '#cfe', 12, 'center'); txt('ПАРИЖ', x + 8, y - 6, '#fff', 9); scan(.2); hudFrame('ФРАНЦИЯ', 'ПАРИЖ · РЕГИОН ИЛЬ-ДЕ-ФРАНС', t); vign(.55);
}
function sceneParis(t, T) {
  const u = ease(clamp(t / T, 0, 1)), sc = lerp(1, 3.4, u), tx = lerp(PW / 2, 310, u), ty = lerp(PH / 2, 70, u);
  mapBase(); p.save(); p.translate(PW / 2, PH / 2); p.scale(sc, sc); p.translate(-tx, -ty); seed = 11;
  for (let i = 0; i < 520; i++) { const a = rs() * TAU, d = Math.pow(rs(), .6) * 260, x = PW / 2 + Math.cos(a) * d * 1.3, y = PH / 2 + Math.sin(a) * d * .8, w = 5 + rs() * 12, h = 4 + rs() * 8, g = 40 + rs() * 40 | 0; R(x, y, w, h, `rgb(${g},${g + 8},${g + 14})`) }
  p.strokeStyle = '#2d78b5'; p.lineWidth = 5; p.beginPath(); p.moveTo(40, 150); p.bezierCurveTo(120, 90, 160, 170, 210, 120); p.bezierCurveTo(260, 70, 310, 130, 380, 90); p.stroke(); p.strokeStyle = '#3c8ac6'; p.lineWidth = 2; p.stroke();
  p.strokeStyle = '#d8b04a'; p.lineWidth = 2; p.beginPath(); p.ellipse(PW / 2, PH / 2, 105, 70, 0, 0, TAU); p.stroke(); p.strokeStyle = '#8a9aa6'; p.lineWidth = 1; for (let i = 0; i < 10; i++) { const a = i * TAU / 10; p.beginPath(); p.moveTo(PW / 2 + Math.cos(a) * 105, PH / 2 + Math.sin(a) * 70); p.lineTo(PW / 2 + Math.cos(a) * 240, PH / 2 + Math.sin(a) * 160); p.stroke() }
  // аэропорт (северо-восток)
  const ax = 322, ay = 62; R(ax - 26, ay - 3, 52, 4, '#555'); R(ax - 22, ay + 12, 48, 4, '#555'); p.fillStyle = '#e8d070'; p.fillRect(ax - 8, ay - 8, 16, 10); p.strokeStyle = '#ff5050'; p.lineWidth = 1 / sc * 1.5; p.beginPath(); p.arc(ax, ay + 4, 14 + Math.sin(t * 7) * 2, 0, TAU); p.stroke(); p.restore();
  txt('ПАРИЖ', 120, 120, '#9fd', 9, 'center'); p.save(); p.translate(PW / 2, PH / 2); p.scale(sc, sc); p.translate(-tx, -ty); txt('АЭРОПОРТ', ax, ay - 14, '#ffd', 6 + 0, 'center'); p.restore(); scan(.2); hudFrame('ПАРИЖ', 'ЦЕЛЬ: АЭРОПОРТ · ТЕРМИНАЛ 2', t); vign(.55);
}
function sceneAirport(t, T) {
  const u = ease(clamp(t / T, 0, 1)), sc = lerp(1, 4.2, u), tx = lerp(PW / 2, 214, u), ty = lerp(PH / 2, 96, u);
  p.fillStyle = '#26332a'; p.fillRect(0, 0, PW, PH); p.save(); p.translate(PW / 2, PH / 2); p.scale(sc, sc); p.translate(-tx, -ty);
  R(0, 128, PW, 12, '#33373b'); for (let x = 4; x < PW; x += 16) R(x, 133, 8, 1, '#ddd'); R(0, 40, PW, 10, '#33373b'); for (let x = 4; x < PW; x += 16) R(x, 45, 8, 1, '#ddd'); R(0, 84, PW, 4, '#44484c');
  for (let i = 0; i < 8; i++) { const x = 40 + i * 40, y = 58 + (i % 2) * 18; R(x, y, 16, 3, '#ccc'); R(x + 6, y - 5, 3, 13, '#ccc'); R(x + 13, y - 1, 3, 5, '#aaa') } R(190, 90, 70, 26, '#8f9aa5'); R(196, 94, 58, 18, '#6c7783'); for (let x = 198; x < 252; x += 8) R(x, 98, 5, 10, '#7fa6c2'); R(204, 82, 14, 8, '#7a8691'); R(232, 82, 14, 8, '#7a8691');
  p.strokeStyle = '#ff5050'; p.lineWidth = 1 / sc * 1.4; p.strokeRect(190, 90, 70, 26); p.restore(); scan(.18); hudFrame('ТЕРМИНАЛ 2', 'ВХОД: ЮГ · ГРУППА ВЫСАЖИВАЕТСЯ', t); vign(.55);
}

// ---------- финал: вертолёт, вид от первого лица ----------
function opr(x, y, o) { // боец GIGN, сидящий лицом к зрителю
  const br = Math.round(Math.sin(performance.now() / 420 + x) * 1), N = '#141c52', D = '#0d1338', K = '#06070c';
  R(x - 12, y + 22, 10, 20, D); R(x + 2, y + 22, 10, 20, D); R(x - 14, y + 40, 12, 5, K); R(x + 2, y + 40, 12, 5, K);
  y += br; R(x - 14, y - 2, 28, 26, N); R(x - 19, y, 7, 20, N); R(x + 12, y, 7, 20, N); R(x - 19, y - 2, 9, 5, D); R(x + 10, y - 2, 9, 5, D);
  R(x - 19, y + 19, 7, 7, K); R(x + 12, y + 19, 7, 7, K);
  for (const i of [-10, -3, 4]) { R(x + i, y + 13, 6, 9, K); R(x + i + 1, y + 14, 4, 1, '#2a2f45') } R(x - 14, y + 23, 28, 3, K);
  R(x - 12, y - 6, 2, 14, K); R(x - 1, y - 1, 2, 2, '#d22');
  p.fillStyle = '#fff'; p.font = 'bold 8px monospace'; p.textAlign = 'center'; p.fillText('GIGN', x, y + 10);
  R(x - 7, y - 15, 14, 14, '#e8c39a'); R(x - 7, y - 8, 14, 8, '#3a2a10'); R(x - 4, y - 6, 8, 1, '#1d1406'); R(x - 5, y - 12, 3, 2, '#4ad'); R(x + 2, y - 12, 3, 2, '#4ad'); R(x - 5, y - 14, 3, 1, '#3a2a10'); R(x + 2, y - 14, 3, 1, '#3a2a10');
  R(x - 9, y - 21, 18, 7, '#0f1546'); R(x - 7, y - 23, 14, 3, '#0f1546'); R(x - 9, y - 15, 18, 1, K);
}
function sceneOutro(t) {
  const sway = Math.sin(t * 1.7) * 1.6, shk = Math.sin(t * 31) * .5 + Math.sin(t * 19) * .4;
  const pan = clamp((t - 6) / 2.4, 0, 1), tilt = clamp((t - 10.2) / 2.4, 0, 1), dx = lerp(0, 92, ease(pan)), dy = lerp(0, 150, ease(tilt));
  p.save(); p.translate(((-dx + sway) | 0), ((-dy + shk) | 0));
  // небо в проёме двери (мир: x 230..520)
  const sk = p.createLinearGradient(0, 0, 0, 250); sk.addColorStop(0, '#2d3f66'); sk.addColorStop(.55, '#d98c5a'); sk.addColorStop(1, '#f1c27a'); p.fillStyle = sk; p.fillRect(236, 0, 300, 250);
  for (let i = 0; i < 6; i++) { const cx = ((i * 97 - t * (28 + i * 5)) % 360 + 360) % 360 + 200, cy = 40 + i * 26; p.globalAlpha = .45; R(cx, cy, 46 + i * 6, 6, '#f6d9b8'); R(cx + 10, cy - 3, 30, 4, '#f6d9b8'); p.globalAlpha = 1 }
  // земля внизу: ночной Париж в огнях
  R(236, 250, 300, 200, '#10131c');
  for (let i = 0; i < 70; i++) { const gx = 236 + (i * 53) % 300, gy = 252 + (i * 37) % 160; R(gx, gy, 2, 2, i % 5 === 0 ? '#ffd27a' : i % 3 === 0 ? '#6a7a99' : '#3d4660') }
  for (let i = 0; i < 5; i++) R(236 + i * 60, 262 + i * 24, 300, 2, '#232a3d'); R(330, 250, 6, 200, '#1b2234');
  // кабина: задняя стена и пол
  R(0, 0, 236, 330, '#1c2125'); R(0, 0, 236, 12, '#2a3036'); for (let y = 24; y < 200; y += 26) R(0, y, 236, 2, '#15191c'); R(40, 30, 60, 40, '#262c32'); R(46, 36, 48, 28, '#0e1114'); R(250 + 190, 0, 100, 330, '#1c2125');
  R(0, 190, 236, 140, '#15181b'); R(236, 190, 300, 6, '#2a3036'); R(236, 196, 300, 3, '#0d0f11');
  R(236, 0, 6, 196, '#2a3036'); R(236, 0, 300, 5, '#2a3036');
  // скамья и бойцы напротив
  R(30, 128, 206, 8, '#2f363c'); R(30, 136, 206, 4, '#14181b'); opr(70, 96, { c: '#2a3036' }); opr(140, 96, { c: '#272e33' });
  // курильщик (Бык) у двери
  const bx = 205, by = 96, T = t;
  R(bx - 30, 128, 60, 8, '#2f363c'); R(bx - 30, 136, 60, 4, '#14181b'); opr(bx, by, { c: '#2c343a' });
  // рука с сигарой
  const toMouth = clamp((T - 2.6) / 1.0, 0, 1), away = clamp((T - 9.3) / .9, 0, 1), puff = (T > 5.2 && T < 6.4) ? Math.sin((T - 5.2) * 5) : 0;
  let hx = lerp(bx + 15, bx + 4, ease(toMouth)), hy = lerp(by + 20, by - 2, ease(toMouth)); if (T > 4.8 && T < 7.6) { hy += puff * -1.5 } hx = lerp(hx, bx + 70, ease(away)); hy = lerp(hy, by + 8, ease(away));
  const dropped = T > 10.2; R(bx + 10, by + 12, 6, 12, '#2c343a'); if (!dropped) { R(hx, hy, 6, 6, '#c9a27e'); R(hx + 1, hy + 1, 12, 3, '#6b3f1f'); if (T > 4.4) { const g = .6 + .4 * Math.sin(T * 9); R(hx + 13, hy + 1, 2, 3, `rgb(${255},${(120 + g * 90) | 0},40)`) } } else R(hx, hy, 6, 6, '#c9a27e');
  // зажигалка: вспышка и свет на лице
  if (T > 3.6 && T < 4.7) { const f = Math.sin((T - 3.6) * 3) ; const rg = p.createRadialGradient(bx + 4, by - 4, 2, bx + 4, by - 4, 46); rg.addColorStop(0, `rgba(255,170,60,${.55 * f})`); rg.addColorStop(1, 'rgba(255,120,20,0)'); p.fillStyle = rg; p.fillRect(bx - 50, by - 50, 110, 110); R(bx + 6, by - 6, 3, 5 + f * 3, '#ffc85a'); R(bx + 6, by - 3, 3, 2, '#fff2b0') }
  // дым
  for (let i = 0; i < 26; i++) { const age = T - 5.0 - i * .22; if (age < 0 || age > 3.6) continue; const px2 = bx + 4 + age * 26 + Math.sin(i * 2.1 + age * 2) * 5, py2 = by - 10 - age * 14; p.globalAlpha = .35 * (1 - age / 3.6); R(px2, py2, 6 + age * 3, 4 + age * 2, '#c9ccd0'); p.globalAlpha = 1 }
  // падающий окурок (виден в окне вида вниз)
  if (dropped) { const a = T - 10.2, ex = bx + 70 + a * 8, ey = by + 8 + a * a * 70 + a * 20, sz = Math.max(2, 5 - a * 1.2); p.globalAlpha = Math.max(0, 1 - a / 2.3); R(ex, ey, sz + 2, sz, '#ff8a2a'); R(ex - 1, ey - 1, sz, sz, '#ffd27a'); for (let k = 1; k < 8; k++) { p.globalAlpha = Math.max(0, (1 - a / 2.3) * (.5 - k * .06)); R(ex - 1 - k * 1.2, ey - k * 5, 1, 4, '#ff7a20') } p.globalAlpha = 1 }
  p.restore();
  // свои руки и оружие внизу кадра (первое лицо)
  const hy2 = 190 + Math.sin(t * 1.7) * 1.5 + shk;
  R(120, hy2 + 10, 150, 40, '#232a2f'); R(150, hy2 - 8, 120, 14, '#14181b'); R(160, hy2 - 12, 70, 6, '#2c3238'); R(232, hy2 - 10, 24, 3, '#b83030');
  R(112, hy2 - 2, 34, 20, '#1a1f23'); R(114, hy2 - 4, 30, 8, '#c9a27e'); R(236, hy2 - 4, 34, 20, '#1a1f23'); R(238, hy2 - 6, 30, 8, '#c9a27e');
  // оттенок: рассвет + виньетка
  p.globalAlpha = .12; R(0, 0, PW, PH, '#ff9a50'); p.globalAlpha = 1; vign(.7);
  if (t > 12.3) { p.globalAlpha = clamp((t - 12.3) / .8, 0, 1); R(0, 0, PW, PH, '#000'); p.globalAlpha = 1 }
  if (t > 13.0) { p.globalAlpha = clamp((t - 13.0) / 1, 0, 1); p.fillStyle = '#dfe6ea'; p.font = 'bold 14px Consolas'; p.textAlign = 'center'; p.fillText('МИССИЯ 1 ВЫПОЛНЕНА', PW / 2, PH / 2 - 2); p.font = '9px Consolas'; p.fillStyle = '#8aa'; p.fillText('GIGN · «Фантом»', PW / 2, PH / 2 + 12); p.textAlign = 'left'; p.globalAlpha = 1 }
}
const OUTRO = [{ d: 15.5, fn: sceneOutro, mark: [[0, 'rotor'], [0, 'musicO'], [3.6, 'click'], [3.9, 'flame'], [5.3, 'puff'], [6.6, 'rotor'], [10.2, 'drop'], [11.5, 'rotor']] }];

// ---------- прогон ролика ----------
const fx = (f, draw) => (t, ...r) => { f(t, ...r); draw(t) };
const fxRain = t => { p.globalAlpha = .45; for (let i = 0; i < 150; i++) { const v = 260 + i % 5 * 40, y = (i * 47 + t * v) % PH, x = (i * 89 - t * 60 + PW * 20) % PW; R(x, y, 1, 7, '#bcd'); if (i % 9 === 0) R(x - 2, PH - 20 - i % 30, 5, 1, '#9ab') } p.globalAlpha = 1; if (t % 4.3 < .08) { p.globalAlpha = .5; R(0, 0, PW, PH, '#dfe8ff'); p.globalAlpha = 1 } bars() };
const fxMotes = t => { for (let i = 0; i < 45; i++) { p.globalAlpha = .15 + .2 * Math.abs(Math.sin(t + i)); R((i * 71 + t * (6 + i % 7) + Math.sin(t + i) * 9) % PW, (i * 43 + Math.sin(t * .7 + i * 2) * 14 + PH) % PH, 1 + i % 2, 1 + i % 2, '#ffe9c0') } p.globalAlpha = 1 };
sceneExterior = fx(sceneExterior, fxRain); sceneHall = fx(sceneHall, fxMotes); sceneBase = fx(sceneBase, fxMotes); sceneHeli = fx(sceneHeli, fxMotes);
const SC = [
  { d: 4.6, fn: sceneExterior, mark: [[0.2, 'plane']] },
  { d: 5.4, fn: sceneHall, mark: [[0.5, 'chime']] },
  { d: 9.4, fn: sceneSecurity, mark: [[3.5, 'pfft'], [4.4, 'thud']] },
  { d: 7.4, fn: sceneCam, mark: [[3.4, 'static'], [4.4, 'pause']] },
  { d: 10.4, fn: sceneBase, mark: [[3.4, 'music1']] },
  { d: 12.2, fn: sceneHeli, mark: [[0.2, 'rotor'], [3.6, 'catch']] },
  { d: 6, fn: (t) => sceneWorld(t, 6), mark: [[0.1, 'whoosh'], [0, 'music2']] },
  { d: 4.4, fn: (t) => sceneFrance(t, 4.4), mark: [[0.1, 'whoosh']] },
  { d: 4.4, fn: (t) => sceneParis(t, 4.4), mark: [[0.1, 'whoosh']] },
  { d: 4.6, fn: (t) => sceneAirport(t, 4.6), mark: [[0.1, 'whoosh'], [0, 'music3']] },
];
const cut = Story.cutscene = {
  active: 0, t: 0, i: 0, fired: new Set(), done: null, skipT: 0, last: 0,
  play(done, which) {
    this.sc = which === 'outro' ? OUTRO : SC; audio(); this.active = 1; this.t = 0; this.i = 0; this.fired.clear(); this.done = done; seed = 7; dust.length = 0; this.skipT = 0; this.ended = 0; st = 'story'; pn.style.display = 'none'; Story.ui(1); music.stop();
    if (!this.hookKey) { this.hookKey = 1; addEventListener('keydown', e => { if (cut.active && (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter')) cut.skip() }); addEventListener('mousedown', () => { if (!cut.active) return; let acc = 0; for (const q of cut.sc || SC) { acc += q.d; if (acc > cut.t + .05) break } cut.t = acc }) }
  },
  skip() { if (!this.active || this.ended) return; this.ended = 1; this.fin = 1; this.tf = 0 },
  event(k) {
    if (!AC) return; const t = AC.currentTime;
    if (k === 'plane') { nz(t, 4.2, 400, .8, .25, 'bandpass', 2400) }
    else if (k === 'chime') { tn(t, 1.2, 880, 880, .1); tn(t + .35, 1.4, 660, 660, .1); nz(t, 5, 700, .5, .03, 'lowpass') }
    else if (k === 'pfft') { nz(t, .09, 3000, 1, .12, 'highpass'); tn(t, .12, 400, 100, .07, 'square') }
    else if (k === 'thud') { tn(t, .25, 90, 35, .3, 'sine'); nz(t, .2, 200, 1, .1, 'lowpass') }
    else if (k === 'static') { nz(t, 1.5, 3000, .3, .22, 'highpass') }
    else if (k === 'pause') { tn(t, .12, 1200, 1200, .08, 'square'); tn(t + .1, .6, 90, 60, .12) }
    else if (k === 'music1') { music.start(1); music.setLevel(2) }
    else if (k === 'rotor') { for (let i = 0; i < 60; i++) nz(t + i * .09, .07, 130 + i, 1, .05 + Math.min(.12, i * .003), 'lowpass') }
    else if (k === 'catch') { nz(t, .06, 900, 2, .09) }
    else if (k === 'whoosh') { nz(t, .9, 300, .7, .22, 'bandpass', 3000); tn(t, .3, 1400, 1400, .05, 'square') }
    else if (k === 'click') { nz(t, .02, 4200, 4, .12, 'highpass'); nz(t + .12, .02, 3600, 4, .1, 'highpass') }
    else if (k === 'flame') { nz(t, .9, 2400, .6, .05, 'highpass') }
    else if (k === 'puff') { nz(t, 1.1, 500, .6, .06, 'lowpass', 160) }
    else if (k === 'drop') { tn(t, 2.2, 900, 120, .035, 'sine'); music.setLevel(1) }
    else if (k === 'musicO') { music.start(1); music.setLevel(1) }
    else if (k === 'music2') { music.setLevel(3) } else if (k === 'music3') { music.setLevel(3) }
  },
  keyClicks(local) { },
  frame(dt) {
    p.setTransform(1, 0, 0, 1, 0, 0); p.imageSmoothingEnabled = false; this.t += dt; const SCN = this.sc || SC; let ft = this.t, acc = 0, i = 0; for (; i < SCN.length; i++) { if (ft < SCN[i].d) break; ft -= SCN[i].d }
    if (this.fin) { this.tf += dt; if (this.tf > .9) { this.active = 0; try { music.stop() } catch (e) { } this.done && this.done(); return } }
    if (i >= SCN.length) { this.skip(); i = SCN.length - 1; ft = SCN[i].d }
    const sc = SCN[i]; if (this.i !== i) { this.i = i; } for (const [mt, k] of sc.mark) { const key = i + ':' + k; if (ft >= mt && !this.fired.has(key)) { this.fired.add(key); this.event(k) } }
    // стук клавиш в сцене охраны
    if (SCN === SC && i === 2 && ft > 6 && ft < 8.4) { const n = Math.floor((ft - 6) * 11); if (n !== this.kn) { this.kn = n; if (AC) nz(AC.currentTime, .03, 2800 + (n % 3) * 300, 3, .07) } }
    p.globalAlpha = 1; sc.fn(ft, dt); bars();
    // переходы между сценами
    const fi = clamp(ft / .5, 0, 1), fo = clamp((sc.d - ft) / .5, 0, 1), last = i === SCN.length - 1; let a = 1 - Math.min(fi, last ? 1 : fo); if (i === 0) a = 1 - Math.min(clamp(ft / 1.2, 0, 1), fo); if (!(SCN === SC && i >= 6 && i < 9) && a > 0) { p.fillStyle = `rgba(0,0,0,${a})`; p.fillRect(0, 0, PW, PH) } else if (SCN === SC && i >= 6 && i < 9 && fo < 1) { p.fillStyle = `rgba(10,27,38,${1 - fo})`; p.fillRect(0, 0, PW, PH) }
    if (last && ft > sc.d - 1.2) { p.fillStyle = `rgba(0,0,0,${clamp((ft - (sc.d - 1.2)) / 1.0, 0, 1)})`; p.fillRect(0, 0, PW, PH) }
    if (this.fin) { p.fillStyle = `rgba(0,0,0,${clamp(this.tf / .8, 0, 1)})`; p.fillRect(0, 0, PW, PH) }
    // вывод на экран
    const w = cvW(), h = cvH(), k = Math.min(w / PW, h / PH); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = false; g.drawImage(px, (w - PW * k) / 2, (h - PH * k) / 2, PW * k, PH * k);
    g.font = '13px Consolas'; g.fillStyle = 'rgba(255,255,255,.45)'; g.textAlign = 'right'; g.fillText('Клик — дальше · Пробел / Esc — пропустить всё', w - 18, h - 14); g.textAlign = 'left';
  }
};
const cvW = () => (typeof W !== 'undefined' ? W : innerWidth), cvH = () => (typeof H !== 'undefined' ? H : innerHeight);
})();
