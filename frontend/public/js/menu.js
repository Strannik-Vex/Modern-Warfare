// Главное меню, меню сюжета, мастерская оружия
(() => {
'use strict';
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };
const PARTS = {
  sil: { n: 'Глушитель', p: 600, d: '+ враги слышат выстрел только вблизи, тихий звук · − урон 10%' },
  sight: { n: 'Коллиматорный прицел', p: 500, d: '+ точка прицела, разброс −20% · − разброс на бегу +20%' },
  grip: { n: 'Тактическая рукоять', p: 450, d: '+ разброс −30% · − темп стрельбы −15%' },
  gl: { n: 'Подствольный гранатомёт (B)', p: 900, d: '+ 3 гранаты на миссию · − скорость бойца −8%' },
  laser: { n: 'Лазерный указатель', p: 350, d: '+ луч, разброс −25% · − враги замечают свет лазера вблизи' }
};
const G = window.Gun = Object.assign({ money: 1500, own: {}, eq: {}, gl: 3 }, store('mwfGun'));
const save = () => store('mwfGun', { money: G.money, own: G.own, eq: G.eq });
G.pay = n => { G.money += n; save() };

let root, cv, raf = 0, view = '';
const btn = (t, f, off) => { const b = document.createElement('button'); b.innerHTML = t; b.disabled = !!off; b.style.cssText = 'display:block;width:min(360px,80vw);margin:8px 0;padding:13px 18px;text-align:left;font:bold 16px Consolas,monospace;letter-spacing:.5px;background:linear-gradient(90deg,rgba(24,28,20,.92),rgba(24,28,20,.7));border:1px solid var(--line2);border-left:4px solid ' + (off ? '#444' : 'var(--acc)') + ';border-radius:8px'; b.onclick = f; return b };
function hide() { cancelAnimationFrame(raf); view = ''; root && root.remove() }
function page(name) {
  hide(); view = name; pn.style.zIndex = name === 'classic' ? 40 : '';
  root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0;z-index:35;background:#4a4d51;color:var(--txt);font-family:Consolas,monospace;overflow:auto;zoom:var(--ui)';
  cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  const box = document.createElement('div'); box.style.cssText = 'position:relative;padding:5vh 5vw';
  root.append(cv, box); document.body.appendChild(root); raf = requestAnimationFrame(art); return box;
}
function art(t) {
  const W = cv.width = innerWidth, H = cv.height = innerHeight, g = cv.getContext('2d'); t /= 1000;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#62666b'); bg.addColorStop(1, '#2b2d30'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, Math.min(w, h) * .25); g.fill() };
  const L = (p, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke() };
  const cls = view === 'classic'; if (view === 'story' || cls) for (const [fx, fy, s, dim] of [[.9, .7, .75, .55], [.76, .66, .9, .8], [.6, .62, 1.05, 1]]) { // штурмовая колонна GIGN
    g.save(); g.translate(W * fx, H * fy + Math.sin(t * 1.3 + fx * 9) * 3); g.scale(s * H / 600, s * H / 600); g.filter = `brightness(${dim})`;
    R(-95, -40, 200, 330, cls ? '#34421f' : '#141a3c'); R(-80, 5, 165, 170, '#0b0d14'); for (const x of [-65, -12, 40]) R(x, 120, 44, 60, '#06070b');
    R(-52, -170, 118, 140, '#0c0e14'); g.fillStyle = '#17191d'; g.beginPath(); g.arc(4, -145, 78, Math.PI, 0); g.fill(); R(-74, -150, 156, 24, '#17191d');
    R(-70, -130, 92, 74, cls ? '#8aa05a66' : '#d8cf6a66'); R(-48, -108, 44, 14, '#c99a72'); R(-42, -105, 10, 6, '#4ad'); R(-18, -105, 10, 6, '#4ad'); L([[-64, -122], [-30, -128]], 5, '#fff8');
    L([[50, 0], [5, 100], [-130, 55]], 48, cls ? '#2c3a1a' : '#1a2150'); R(-165, 32, 52, 46, '#08090c'); R(-235, 24, 90, 20, '#111'); R(-170, 38, 22, 44, '#111');
    g.fillStyle = '#e8eef8'; g.beginPath(); g.arc(46, 38, 25, 0, 7); g.fill(); g.fillStyle = cls ? '#6a7d3a' : '#1d5fae'; g.beginPath(); g.arc(46, 38, 18, 0, 7); g.fill();
    if (!cls) { g.fillStyle = '#fff'; g.font = 'bold 28px monospace'; g.textAlign = 'center'; g.fillText('GIGN', -8, 100) } g.restore();
  }
  for (let i = 0; i < 40; i++) { const x = (i * 173 + t * (12 + i % 7 * 5)) % (W + 300) - 150, y = H - 10 - (i * 29) % 110 + Math.sin(t * .6 + i) * 18, r = 60 + i % 5 * 26, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(205,208,212,.17)'); q.addColorStop(1, 'rgba(205,208,212,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) }
  raf = requestAnimationFrame(art);
}
// режим «Казаки-разбойники» подгружается при первом входе: он надстраивается над основной игрой
function krLoad(cb) { if (window.KR) return cb(); const s = document.createElement('script'); s.src = '/js/kr.js'; s.onload = cb; document.head.appendChild(s) }
function classic() { page('classic'); root.style.pointerEvents = 'none'; root.style.overflow = 'hidden'; root.style.zIndex = 20; const t = document.createElement('div'); t.style.cssText = 'position:fixed;left:0;right:0;top:3vh;text-align:center;font:bold 34px Consolas,monospace;letter-spacing:6px;color:var(--acc);text-shadow:0 2px 12px #000'; t.textContent = 'ЗАХВАТ ТОЧЕК'; root.appendChild(t) }
function home() {
  const box = page('home'); box.innerHTML = '<h1 style="text-align:center">MODERN WARFARE: FRONTLINE</h1>';
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:4vw;justify-content:center;flex-wrap:wrap;margin-top:8vh';
  const card = (title, svg, f) => { const b = btn(`<svg viewBox="0 0 100 100" width="140" fill="none" stroke="#d1b84a" stroke-width="6">${svg}</svg><div style="font-size:22px">${title}</div>`, f); b.style.width = '270px'; b.style.padding = '30px'; b.style.textAlign = 'center'; row.appendChild(b) };
  card('СЮЖЕТ', '<path d="M20 55Q20 15 50 15T80 55V68H20Z"/><path d="M26 48H74V66H26Z" fill="#d8cf6a55"/><path d="M34 68V85H66V68"/>', story);
  card('ЗАХВАТ ТОЧЕК', '<path d="M28 90V10M28 14H80L66 30L80 46H28"/><ellipse cx="50" cy="90" rx="36" ry="7"/>', classic);
  card('КАЗАКИ-РАЗБОЙНИКИ', '<path d="M18 88L76 12M82 88L24 12M72 17L91 33L72 34L68 49L54 39M28 17L9 33L28 34L32 49L46 39"/><circle cx="50" cy="72" r="10"/>',()=>{hide();krLoad(()=>KR.open())});
  box.appendChild(row);
  const sm = document.createElement('div'); sm.style.cssText = 'display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:6vh';
  for (const [t, f] of [['⚙ Настройки', () => MWSet.open('Управление', home)], ['💡 Поддержка и предложения', () => Support.open()]]) { const b = btn(t, f); b.style.width = 'auto'; sm.append(b) }
  box.appendChild(sm);
}
function story() {
  const box = page('story'), sv = store('mwfSave'); box.innerHTML = `<h1>СЮЖЕТ</h1><p>Бюджет отряда: ${G.money} €</p>`;
  const go = (m, cp, f) => { hide(); G.gl = 3; if (m === 3) Story.begin(3, 0, f || {}); else if (m === 2) cp ? Story.begin(2, cp, {}) : Story.startM3(); else if (m === 0) cp ? Story.begin(0, cp, {}) : Story.start(); else cp ? Story.begin(1, cp, {}) : Story.startM2() };
  box.append(
    btn('ПРОДОЛЖИТЬ', () => go(sv.m, sv.cp, sv.f), !sv),
    btn('НОВАЯ ИГРА', () => { store('mwfSave', { m: 0, cp: 0 }); go(0, 0) }),
    btn('МИССИЯ 2: ОБМЕН', () => go(1, 0)),
    btn('МИССИЯ 3: КУКЛОВОД', () => go(2, 0)),
    btn('РЕДАКТИРОВАТЬ ОРУЖИЕ', shop),
    btn('НАСТРОЙКИ', () => MWSet.open('Геймплей', story)),
    btn('ПОДДЕРЖКА И ПРЕДЛОЖЕНИЯ', () => Support.open()),
    btn('← НАЗАД', home));
}
function shop() {
  const box = page('shop'); box.innerHTML = `<h2>МАСТЕРСКАЯ · ${G.money} €</h2><p>За каждого убитого в сюжете врага: +60 €</p>`;
  for (const [k, p] of Object.entries(PARTS)) { const own = G.own[k], on = G.eq[k];
    const b = btn(`${p.n} — ${on ? 'УСТАНОВЛЕНО (снять)' : own ? 'установить' : p.p + ' €'}<br><span style="font:13px monospace;color:#bbb">${p.d}</span>`, () => { if (!own) { if (G.money < p.p) return; G.money -= p.p; G.own[k] = 1 } G.eq[k] = !on; save(); shop() }, !own && G.money < p.p); b.style.width = 'min(560px,90vw)'; box.appendChild(b) }
  box.appendChild(btn('← НАЗАД', story));
}
setInterval(() => { if (view === 'classic' && typeof st !== 'undefined' && st !== 'menu') hide() }, 300);
setInterval(() => { if (window.Story && Story.active) { if (view) hide(); const S = Story.get(); if (S) store('mwfSave', { m: S.missionIdx || 0, cp: S.checkpoint || 0, f: S.missionIdx === 3 ? { surv: S.flags.surv, partner: S.flags.partner } : undefined }) } }, 1000);
window.MWHome = home;
const orig = menu;
window.menu = function () { const fromStory = Story.wasStory; orig.apply(this, arguments); Story.wasStory = 0; fromStory ? story() : home() };
const stop = Story.stop; Story.stop = () => { Story.wasStory = 1; stop() };
for (const n of ['start', 'startM2', 'startM3', 'startNoCut', 'begin']) { const f = Story[n]; Story[n] = (...a) => { hide(); G.gl = 3; return f(...a) } }
if (typeof st !== 'undefined' && st === 'menu' && pan === 'menu') home();
})();
