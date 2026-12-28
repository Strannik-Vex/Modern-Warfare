// Ветер, газы, непроходимые декорации и реакции людей
(() => {
'use strict';
const TAU = Math.PI * 2, rnd = Math.random, rr = (a, b) => a + rnd() * (b - a);
const TYPES = { tear: { n: 'слезоточивый газ', c: '210,210,190', t: 18 }, poison: { n: 'ядовитый газ', c: '120,190,60', t: 16 }, fire: { n: 'горючая смесь', c: '255,120,30', t: 9 } };
const wind = { a: rnd() * TAU, s: 12, to: rnd() * TAU, next: 0 };
let clouds = [], clock = 0, scan = 0;
const sprites = {}; // один нарисованный клуб на цвет: дёшево
const sprite = c => sprites[c] || (sprites[c] = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), q = x.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, `rgba(${c},.75)`); q.addColorStop(1, `rgba(${c},0)`); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return k })());
const say = (e, s, t = 2) => { if (e !== P && !(e.sayT > 0)) { e.say = s; e.sayT = t } };
const pickOf = a => a[rnd() * a.length | 0];
function cloud(x, y, ty) { clouds.push({ x, y, ty, r: 30, t: TYPES[ty].t, p: Array.from({ length: 9 }, () => [rr(-1, 1), rr(-1, 1), rr(.6, 1.1)]) }); if (clouds.length > 10) clouds.shift() }
const flee = (e, x, y, t) => { e.flee = { x, y, t } };
window.Gas = {
  wind, cloud,
  burst(g1) { if (!TYPES[g1.ty]) return false; cloud(g1.x, g1.y, g1.ty); snd('boom', g1.x, g1.y); note('Пошёл ' + TYPES[g1.ty].n); return true },
  alarm(x, y, r) { // реакция на взрыв
    for (const e of A) { if (e.st === 'd' || e.st === 'w' || e.veh) continue; const d = Math.hypot(e.x - x, e.y - y); if (d > r) continue;
      if (e.t === 'c') { flee(e, x, y, rr(4, 7)); say(e, pickOf(['Бежим!', 'Помогите!', 'Нас бомбят!'])) } else if (d < r * .6) { e.stun = Math.max(e.stun || 0, rr(.3, .7)); say(e, pickOf(['Ложись!', 'Граната!', 'Прикройся!'])) } }
  },
  draw(g, sx, sy, Z) {
    for (const c of clouds) { const k = Math.min(1, c.t / 3); g.globalAlpha = k * .8; const im = sprite(TYPES[c.ty].c); for (const [dx, dy, s] of c.p) { const R = c.r * s * Z; g.drawImage(im, sx(c.x + dx * c.r * .6) - R, sy(c.y + dy * c.r * .6) - R, R * 2, R * 2) } }
    g.globalAlpha = 1; const x = 34, y = 190; g.fillStyle = '#0008'; g.fillRect(8, y - 22, 118, 44); g.save(); g.translate(x, y); g.rotate(wind.a); g.fillStyle = '#9fd4ff'; g.fillRect(-14, -2, 22, 4); g.beginPath(); g.moveTo(16, 0); g.lineTo(5, -8); g.lineTo(5, 8); g.fill(); g.restore(); g.fillStyle = '#fff'; g.font = '12px monospace'; g.textAlign = 'left'; g.fillText('ветер ' + (wind.s / 4 | 0) + ' м/с', 56, y + 4);
  },
  update(dt) {
    clock += dt; if (clock > wind.next) { wind.next = clock + rr(12, 25); wind.to = rnd() * TAU; wind.ts = rr(4, 34) }
    wind.a += Math.atan2(Math.sin(wind.to - wind.a), Math.cos(wind.to - wind.a)) * dt * .3; wind.s += ((wind.ts ?? wind.s) - wind.s) * dt * .3;
    const wx_ = Math.cos(wind.a) * wind.s, wy_ = Math.sin(wind.a) * wind.s;
    for (const c of clouds) { c.t -= dt; c.x += wx_ * dt; c.y += wy_ * dt; c.r = Math.min(120, c.r + dt * (14 + wind.s * .4)) } clouds = clouds.filter(c => c.t > 0);
    for (const s of SM) { s.x += wx_ * dt; s.y += wy_ * dt }
    for (const g1 of GR) { g1.x += wx_ * dt * .5; g1.y += wy_ * dt * .5 }
    const people = A.concat(P.dead ? [] : [P]);
    for (const e of people) if (e.flee && e.st !== 'd' && e.st !== 'w') { e.flee.t -= dt; const a = Math.atan2(e.y - e.flee.y, e.x - e.flee.x); mv(e, Math.cos(a) * 80 * dt, Math.sin(a) * 80 * dt, 9); e.a = a; e.mvg = 1; e.ph = (e.ph || 0) + dt * 8; if (e.flee.t <= 0) e.flee = null }
    scan -= dt; if (scan > 0) return; scan = .4; // реакции считаем 2–3 раза в секунду
    for (const e of people) {
      if (e.st === 'd' || e.veh) { if (e.st === 'd' && !e.mourned) { e.mourned = 1; for (const o of A) if (o !== e && o.st !== 'd' && Math.hypot(o.x - e.x, o.y - e.y) < 160) { if (o.t === 'c') flee(o, e.x, e.y, 3); say(o, o.t === e.t ? pickOf(['Наш убит!', 'Медика сюда!', 'Нет!']) : 'Минус один!') } } continue }
      for (const c of clouds) { if (Math.hypot(e.x - c.x, e.y - c.y) > c.r * .8) continue;
        if (c.ty === 'tear') { e.cd = Math.max(e.cd || 0, .8); if (e !== P) { flee(e, c.x, c.y, 1.5); say(e, pickOf(['Кхе-кхе!', 'Глаза!', 'Не вижу!'])) } else shake = Math.max(shake, 5) }
        else if (c.ty === 'poison') { hurt(e, 3, null); if (e !== P) { flee(e, c.x, c.y, 2); say(e, pickOf(['Газ!', 'Не могу дышать!', 'Кхааа!'])) } }
        else { hurt(e, 9, null); if (e !== P) { flee(e, c.x, c.y, 2); say(e, pickOf(['Горю!', 'А-а-а!'])) } } }
    }
    if (shot && bt - shot.t < .5) for (const e of A) if (e.t === 'c' && e.st !== 'd' && !e.flee && Math.hypot(e.x - shot.x, e.y - shot.y) < 220) { flee(e, shot.x, shot.y, 3); say(e, 'Стреляют!') }
  }
};
// декорации нельзя пройти насквозь (дроны летают над ними)
const bl = blocked; window.blocked = function (x, y, r, vh) { const o = bl(x, y, r, vh); if (o || r === 6 || !window.Dmg?.propAt) return o; return Dmg.propAt(x, y, r) || 0 };
const upd = update; window.update = function (dt) {
  upd(dt); Gas.update(dt);
  for (const e of A.concat([P])) if (!e.veh && e.st !== 'd') { const p = Dmg.propAt(e.x, e.y, 5); if (p) { const a = Math.atan2(e.y - p.y, e.x - p.x); e.x += Math.cos(a) * 90 * dt; e.y += Math.sin(a) * 90 * dt } } // застрявших выталкиваем
};
const ng = newGame; window.newGame = function (...a) { clouds = []; const r = ng.apply(this, a); Object.assign(P.gr, { tear: 3, poison: 2, fire: 2 }); return r };
})();
