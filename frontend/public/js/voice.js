// Озвучка: файлы нейроголоса (tools/make_voices.py), иначе «живой» голос браузера; фоновые звуки
(() => {
'use strict';
let lines = [], cur = null, last = '', au, bed = null, bedKind = null;
fetch('/audio/lines.json').then(r => r.json()).then(j => lines = j).catch(() => { });
const V = window.Voice = {
  stop() { if (cur) { cur.pause(); cur = null } window.speechSynthesis?.cancel(); last = ''; V.amb(null) },
  say(text) {
    if (!text || text === last) return; last = text;
    const i = lines.findIndex(l => l.key === text); if (i < 0) return;
    cur?.pause(); const a = cur = new Audio(`/audio/voice/${i}.wav`);
    a.onerror = () => { // файла нет: только естественные голоса, робота не включаем
      const v = window.speechSynthesis?.getVoices().find(v => /^ru/i.test(v.lang) && /natural|online|google/i.test(v.name)); if (!v) return;
      const u = new SpeechSynthesisUtterance(lines[i].text); u.voice = v; u.lang = v.lang; speechSynthesis.cancel(); speechSynthesis.speak(u) };
    a.play().catch(() => { });
  },
  amb(kind) { // rain | wind | rotor | fire
    if (kind === bedKind) return; bedKind = kind; bed?.stop(); bed = null; if (!kind) return;
    au = au || new AudioContext(); au.resume();
    const [type, f, vol, lfo] = { rain: ['highpass', 2200, .07, 0], wind: ['bandpass', 380, .22, .2], rotor: ['lowpass', 230, .5, 11], fire: ['lowpass', 900, .25, 7] }[kind];
    const b = au.createBuffer(1, au.sampleRate * 2, au.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const s = au.createBufferSource(), fl = au.createBiquadFilter(), g = au.createGain(); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; g.gain.value = vol;
    if (lfo) { const o = au.createOscillator(), d = au.createGain(); o.frequency.value = lfo; d.gain.value = vol * .7; o.connect(d).connect(g.gain); o.start() }
    s.connect(fl).connect(g).connect(au.destination); s.start(); bed = s;
  }
};
if (window.Story?.sub) { const sub = Story.sub; Story.sub = (who, text, ...r) => { V.say(who + ': ' + text); return sub(who, text, ...r) } }
})();
