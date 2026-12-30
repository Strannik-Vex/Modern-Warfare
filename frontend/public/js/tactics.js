// Тактика малых групп спецназа для военных НПС в «Захвате точек».
// Основа — приёмы из «Тактики спецназа» (Колпакиди): малые группы 5–10 человек, действия внезапно
// и ночью, засады и налёты, быстрый отход после удара, связь жестами/голосом, а не рацией.
// В игре: огневые группы по 4 бойца (роли по uid&3), прикрывающий огонь + обход с фланга,
// перебежки с прикрытием (оверватч), засада с огнём в упор, отход под дымом, круговой обзор.
(() => {
'use strict';
const rnd = Math.random, role = e => e.uid & 3; // 0 командир, 1 пулемёт/прикрытие, 2 и 3 — фланги
const Tac = window.Tac = { on: true, role };

const regular = e => e.on !== 0 && !e.boss && !e.off && !e.veh && e.k !== 'medic' && e.w !== 'snp' && e.w !== 'm82' && (e.t === 'e' || e.t === 'a');
function mates(e) { // живые бойцы своей группы поблизости (кэш .6 с)
  if (e._mt && bt - e._mtT < .6) return e._mt;
  const k = e.uid >> 2; e._mtT = bt;
  return e._mt = A.filter(o => o !== e && o.t === e.t && o.st !== 'd' && !o.veh && (o.uid >> 2) === k && dist(o, e) < 520);
}
function losses(e) { const k = e.uid >> 2; return A.reduce((n, o) => n + (o.t === e.t && o.st === 'd' && (o.uid >> 2) === k && bt - (o.dT || -99) < 25 && dist(o, e) < 520 ? 1 : 0), 0) }
function call(e, txt) { if (e.sayT <= 0 && rnd() < .5) say(e, txt) }

// Бой с обнаруженной целью. true — движение выбрано тактикой (стрельбу ведёт обычный код).
Tac.engage = function (e, tg, d, dt, sp) {
  if (e.fixed && e.st !== 'd') { if (tg.k !== 'fpv') e.a = Math.atan2(tg.y - e.y, tg.x - e.x); return true } // пулемётное гнездо
  if (!Tac.on || !regular(e) || tg.k === 'fpv') return false;
  const m = mates(e); if (!m.length) return false;
  const r = role(e), base = Math.atan2(e.y - tg.y, e.x - tg.x);
  e.sup = 0;
  // 1) отход под дымом при потерях
  if (bt < (e.wdT || 0) || (losses(e) >= 2 && d < 420)) {
    if (!(bt < (e.wdT || 0))) { e.wdT = bt + 8; call(e, pick(['Отходим, прикрывай!', 'Потери! Отход!', 'Назад, перегруппировка!'])) }
    const grp = Tac.G[e.t + (e.uid >> 2)] = Tac.G[e.t + (e.uid >> 2)] || { smk: 0 };
    if (bt > grp.smk) { grp.smk = bt + 30; GR.push({ x: e.x, y: e.y, vx: (tg.x - e.x) * .45, vy: (tg.y - e.y) * .45, f: 1.2, ty: 'smoke', own: e.t === 'e' ? 'e' : 'p' }) }
    const hx = e.t === 'a' && !P.dead ? P.x : e.hx, hy = e.t === 'a' && !P.dead ? P.y : e.hy;
    const cv = cover(e, tg);
    if (cv && dist(e, cv) > 8) stepTo(e, cv.x, cv.y, sp * 1.2, dt); else stepTo(e, e.x + (hx - tg.x) * .2, e.y + (hy - tg.y) * .2, sp * 1.2, dt);
    return true;
  }
  // союзники не уходят далеко от игрока в режиме «за мной»
  const leash = e.t === 'a' && e.mode === 'follow' && !P.dead && dist(e, P) > 330;
  if (leash) return false;
  // 2) засада: засевшие не открывают огонь, пока цель не подошла вплотную
  if (bt < (e.amb || 0)) return true;
  call(e, 'Контакт ' + dir8(tg.x - e.x, tg.y - e.y) + '!');
  // 3) роли
  if (r === 1) { // база огня: подавляет, держит дистанцию, прячется за укрытием
    e.sup = 1; e.cvT = (e.cvT || 0) - dt;
    if (d > 400) stepTo(e, tg.x, tg.y, sp * .7, dt);
    else if (d < 170) stepTo(e, e.x * 2 - tg.x, e.y * 2 - tg.y, sp * .8, dt);
    else { if (e.cvT <= 0) { e.cov = cover(e, tg); e.cvT = 1.3 } if (e.cov && dist(e, e.cov) > 8) stepTo(e, e.cov.x, e.cov.y, sp, dt); else e.a = Math.atan2(tg.y - e.y, tg.x - e.x) }
    return true;
  }
  if ((r === 2 || r === 3) && m.some(o => role(o) < 2 || o.sup)) { // обход с фланга под прикрытием огня
    if (e.fkA == null) { e.fkA = base; e.fkT = 0; call(e, 'Иду в обход!') }
    e.fkT += dt;
    const side = r === 2 ? 1 : -1, ang = ad(e.fkA, base);
    if (Math.abs(ang) < 1.5 && e.fkT < 10) {
      e.fkA += side * dt * .8; const rad = Math.max(160, Math.min(d, 260));
      stepTo(e, tg.x + Math.cos(e.fkA) * rad, tg.y + Math.sin(e.fkA) * rad, sp * 1.2, dt);
    } else if (d > 130) stepTo(e, tg.x, tg.y, sp, dt); // вышел во фланг — сближение, гранаты бросает обычный код
    else strafe(e, tg, dt, sp);
    return true;
  }
  // командир: держится на средней дистанции за укрытием и направляет огонь
  e.cvT = (e.cvT || 0) - dt;
  if (d > 330) stepTo(e, tg.x, tg.y, sp * .8, dt);
  else if (d < 120) stepTo(e, e.x * 2 - tg.x, e.y * 2 - tg.y, sp * .8, dt);
  else { if (e.cvT <= 0) { e.cov = cover(e, tg); e.cvT = 1.5 } if (e.cov && dist(e, e.cov) > 8) stepTo(e, e.cov.x, e.cov.y, sp, dt); else strafe(e, tg, dt, sp) }
  return true;
};

// Движение к последней известной точке цели: перебежки парами (одни идут, другие прикрывают); часть группы — засада.
Tac.advance = function (e, dt, sp) {
  if (e.fixed) return true;
  if (!Tac.on || !regular(e) || e.t !== 'e') return false;
  const m = mates(e); if (m.length < 2) return false;
  const r = role(e), age = bt - e.lk.t;
  if ((r === 1 || r === 2) && age > 3 && bt > (e.ambCd || 0) && !(e.amb > bt)) { e.amb = bt + 8; e.ambCd = bt + 30 } // засада у пути цели
  if (e.amb > bt) { e.a += ad(Math.atan2(e.lk.y - e.y, e.lk.x - e.x), e.a) * Math.min(1, dt * 4); return true }
  const phase = Math.floor(bt / 1.6) + (e.uid & 1);
  if (phase & 1) { e.a += ad(Math.atan2(e.lk.y - e.y, e.lk.x - e.x), e.a) * Math.min(1, dt * 5); return true } // прикрывает перебежку
  stepTo(e, e.lk.x, e.lk.y, sp * 1.15, dt); return true;
};

// Круговой обзор: стоящие бойцы смотрят каждый в свой сектор.
Tac.scan = function (e, dt) {
  if (!Tac.on || !regular(e) || e.fixed || e.mvg || e.tgt) return;
  if (e.sa == null) e.sa = e.a;
  e.a += ad(e.sa + role(e) * 1.57 + Math.sin(bt * .35 + e.uid) * .8, e.a) * Math.min(1, dt * 1.5);
};

Tac.G = {};
// Засада: огонь только когда цель подошла вплотную (или по ним уже стреляли); пулемётчик ведёт плотный огонь.
const fire0 = window.fire;
window.fire = function (e, tg, sk) {
  if (e.amb != null && bt < e.amb) { if (e.hit > -2 || dist(e, tg) < (e.merc ? 190 + 20 * (e.tier || 0) : 170)) e.amb = 0; else return }
  const c = e.cd; fire0.apply(this, arguments);
  if (e.sup && e.cd > c) e.cd *= .8;
};
})();
