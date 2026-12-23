// Снайпер: вспышка → звук → полёт пули; промахи; визуальное кровотечение
(() => {
'use strict';
let au;
function crack() {
  au = au || new AudioContext(); au.resume(); const n = au.currentTime;
  for (const [delay, f, v, d] of [[0, 2600, 1, .25], [0, 300, 1.1, .7], [.45, 700, .3, 1.1]]) {
    const b = au.createBuffer(1, au.sampleRate * d, au.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length) ** 3;
    const s = au.createBufferSource(), fl = au.createBiquadFilter(), g = au.createGain(); s.buffer = b; fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = v; s.connect(fl).connect(g).connect(au.destination); s.start(n + delay) }
}
window.Sniper = (from, victim, covered, dmg) => {
  const miss = Math.random() < .3, aim = { x: victim.x + (miss ? (Math.random() < .5 ? -1 : 1) * (30 + Math.random() * 30) : 0), y: victim.y + (miss ? 30 - Math.random() * 60 : 0) };
  let t = 0, sounded = 0, done = 0; const FIRE = 0, SOUND = .25, GO = .5, HIT = .85;
  return {
    update(dt) { // true, пока выстрел ещё идёт
      t += dt; if (!sounded && t >= SOUND) { sounded = 1; crack() }
      if (!done && t >= HIT) { done = 1; const S = Story.get(), stop = covered(victim);
        if (!stop && !victim.dead && Math.hypot(victim.x - aim.x, victim.y - aim.y) < 22) { if (victim === S.player) window.Hud?.hit(from); victim.hp -= dmg; victim.bleed = 1; S.shake = 10; S.blood.push({ x: victim.x, y: victim.y, r: 7, t: 60 }); if (victim.hp <= 0) Story.api.kill(victim, from, 'shot') }
        else S.sparks.push({ x: aim.x, y: aim.y, t: .4 }) }
      return t < 1.3;
    },
    draw(c, sx, sy, z) {
      const x = sx(from.x), y = sy(from.y);
      if (t - FIRE < .15) { c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(x, y, 14 * z, 0, 7); c.fill() }
      if (t > GO && t < HIT) { const k = (t - GO) / (HIT - GO), q = Math.max(0, k - .12), at = m => [x + (sx(aim.x) - x) * m, y + (sy(aim.y) - y) * m]; c.strokeStyle = '#ffe9a0'; c.lineWidth = 3; c.beginPath(); c.moveTo(...at(q)); c.lineTo(...at(k)); c.stroke() }
    }
  };
};
// красная пульсация и капли — только пока действует кровотечение
window.Sniper.bleedFx = (c, w, h) => {
  const S = Story.get(), p = S && S.player; if (!p || !p.bleed || p.dead) return;
  const k = .35 + .2 * Math.sin(S.time * 5), q = c.createRadialGradient(w / 2, h / 2, h * .25, w / 2, h / 2, h * .8); q.addColorStop(0, 'rgba(140,0,0,0)'); q.addColorStop(1, `rgba(140,0,0,${k})`); c.fillStyle = q; c.fillRect(0, 0, w, h);
  c.fillStyle = '#8a0505'; for (let i = 0; i < 9; i++) { const x = (i * 263) % w, len = (S.time * 25 + i * 40) % 90; c.fillRect(x, 0, 4, len); c.beginPath(); c.arc(x + 2, len, 4, 0, 7); c.fill() }
  p.bt = (p.bt || 0) + 1; if (p.bt % 20 === 0) S.blood.push({ x: p.x, y: p.y, r: 3, t: 30 });
};
})();
