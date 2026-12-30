// Награда за голову игрока и вражеские наёмники ЧВК («Захват точек»).
// Каждое убийство игроком поднимает цену: боец +$10, офицер +$100, техника +$50, наёмник +$25.
// Чем выше цена, тем больше (до 40) и лучше вооружены наёмники: умеют засады в домах, ставят мины и пулемётные гнёзда.
(() => {
'use strict';
const MAX = 40, B = window.Bounty = { PRICE: { man: 10, off: 100, veh: 50, merc: 25 }, teams: [], mines: [], nests: [], next: 0, min: 50 };
const tier = () => Math.min(5, Math.floor((P.bounty || 0) / 300));
const rank = b => Math.floor((b || 0) / B.min);
const size = b => b >= B.min ? Math.min(MAX, 1 + rank(b)) : 0;
B.reset = () => { B.teams.length = B.mines.length = B.nests.length = B.next = 0 };
B.size = size; B.tier = tier;
B.add = (n, why) => { P.bounty = (P.bounty || 0) + n; P.bountyT = 3; B.last = why };
B.kill = e => { // вызывается из кода убийства врага, только если убил игрок
  B.add(e.merc ? B.PRICE.merc : (e.off || e.boss) ? B.PRICE.off : B.PRICE.man, e.merc ? 'merc' : 'kill');
  if (e.merc) { P.money += 100 + 40 * (e.tier || 0); P.mf = (P.mf || 0) + 100 + 40 * (e.tier || 0); P.mfT = 2.5 }
};
const alive = () => A.filter(e => e.merc && e.st !== 'd');
B.alive = alive;
// Rotate the loadout at every $50, including after reaching the squad cap.
const kits = [
 ['mp5','ar','smg','scr','m4','sg'],
 ['scr','m4','rpk','p90','mp5','ar'],
 ['vss','scr','rpk','m4','p90','aa12'],
 ['rpk','vss','scr','aa12','m4','mg'],
 ['scr','mg','vss','rpk','m4','aa12'],
 ['mg','scr','rpk','vss','aa12','m4']
];
function loadout(i,t,level){
 if((t>=2&&i===3)||(t>=4&&i===7))return 'm82';
 if(i%6===0)return 'ssitp';
 if(i%6===2)return 'srs';
 const kit=kits[t];
 return kit[(level-1+Math.floor(i/6)*2+[0,0,0,1,2,3][i%6])%kit.length];
}

function houseFor(p) { // дом для засады: в глуши на расстоянии от игрока, лучше впереди по ходу
  const R_ = window.Rural; if (!R_) return null;
  let best = null, bs = 1e9;
  for (const s of R_.layout().values()) {
    if (s.shop) continue; const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < 500 || d > 1600) continue;
    const ahead = (s.x - p.x) * Math.cos(p.a) + (s.y - p.y) * Math.sin(p.a), sc = d - Math.max(0, ahead) * .6 + Math.random() * 250;
    if (sc < bs) { bs = sc; best = s }
  }
  return best;
}
function inHouse(s) {
  for (let k = 0; k < 40; k++) { const x = s.x + rr(-s.w + 22, s.w - 22), y = s.y + rr(-s.h + 22, s.h - 22); if (window.Rural.inside(s, x, y) && !blocked(x, y, 10)) return { x, y } }
  return null;
}
function spawnTeam() {
  const t = tier(), level = rank(P.bounty), n = size(P.bounty), site = t >= 1 ? houseFor(P) : null;
  const centre = site ? { x: site.x, y: site.y } : (() => { const a = P.a + rr(-.8, .8), d = rr(700, 1000); return freePt(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d) })();
  gid = Math.ceil(gid / 4) * 4;
  const team = { t0: bt, cx: centre.x, cy: centre.y, mem: [], tier: t, house: site && site.id };
  for (let i = 0; i < n; i++) {
    let pos = site && i < 5 ? inHouse(site) : null;
    if (!pos) { const a = rr(0, 6.28), d = rr(site ? 110 : 20, site ? 190 : 120); pos = freePt(centre.x + Math.cos(a) * d, centre.y + Math.sin(a) * d) }
    const w = loadout(i,t,level), sniper = w === 'm82';
    const e = mkA('e', pos.x, pos.y, '', { merc: 1, tier: t, hp: 110 + 28 * t, mhp: 110 + 28 * t, w, col: '#1d2230', hx: pos.x, hy: pos.y, amb: sniper ? 0 : bt + 9999, team });
    e.mag = WPN[w].mag; e.ammo = 200; e.call = sniper ? 'ЧВК · Barrett' : WPN[w].sound ? 'ЧВК · '+w.toUpperCase() : 'ЧВК'; team.mem.push(e);
  }
  // инженерные работы: мины на подходах, пулемётные гнёзда (с тир 2)
  const toP = Math.atan2(P.y - centre.y, P.x - centre.x);
  for (let i = 0, m = Math.min(14, 2 + t * 2); i < m; i++) {
    const a = toP + rr(-1.1, 1.1), d = rr(120, 260), q = { x: centre.x + Math.cos(a) * d, y: centre.y + Math.sin(a) * d };
    if (!blocked(q.x, q.y, 10)) B.mines.push({ x: q.x, y: q.y, team });
  }
  for (let i = 0, m = t >= 2 ? Math.min(4, t - 1) : 0; i < m; i++) {
    const a = toP + rr(-.9, .9) + i * .3, d = rr(90, 150), q = freePt(centre.x + Math.cos(a) * d, centre.y + Math.sin(a) * d);
    const e = mkA('e', q.x, q.y, '', { merc: 1, fixed: 1, nest: 1, tier: t, hp: 200 + 30 * t, mhp: 200 + 30 * t, w: 'rpk', col: '#1d2230', hx: q.x, hy: q.y, team, amb: bt + 9999 });
    e.mag = WPN.rpk.mag; e.ammo = 400; e.call = 'Гнездо'; e.a = toP + Math.PI; team.mem.push(e); B.nests.push(e);
  }
  B.teams.push(team);
  note('Контракт на вашу голову ($' + P.bounty + '): ЧВК ' + n + ' бойцов, ур. ' + t + (site ? ' — засада в доме неподалёку' : ''));
  return team;
}
B.spawn = spawnTeam;

B.tick = function (dt) {
  if (st !== 'play' || P.dead || (typeof NETG !== 'undefined' && NETG)) return;
  // техника: засчитывается, если по ней последним бил игрок
  for (const v of V) if (v.team === 'e' && v.hp <= 0 && !v._bc) { v._bc = 1; if (bt - (v.lastP || -99) < 20) { B.add(B.PRICE.veh, 'veh'); note('Награда за вашу голову +$' + B.PRICE.veh + ' (техника)') } }
  const live = alive();
  B.teams = B.teams.filter(t => t.mem.some(e => e.st !== 'd'));
  B.nests = B.nests.filter(e => e.st !== 'd');
  B.next = Math.max(0, B.next - dt);
  if (!live.length && B.next <= 0 && (P.bounty || 0) >= B.min) { spawnTeam(); B.next = Math.max(90, 300 - P.bounty / 8) }
  // охота: если игрок не пришёл в засаду, наёмники выходят на поиск
  for (const t of B.teams) {
    const act = t.mem.filter(e => e.st !== 'd' && !e.nest); if (!act.length) continue;
    if (bt - t.t0 > 150 && !t.hunt) { t.hunt = 1; act.forEach(e => e.amb = 0) }
    if (t.hunt && (t.ref || 0) <= bt) { t.ref = bt + 15; act.forEach(e => { if (!e.tgt) e.lk = { x: P.x + rr(-120, 120), y: P.y + rr(-120, 120), t: bt } }) }
    if (act.every(e => Math.hypot(e.x - P.x, e.y - P.y) > 2600)) { t.far = (t.far || 0) + dt; if (t.far > 60) { t.mem.forEach(e => { e.st = 'd'; e.dT = -99; e.hp = 0; e.clean = 1 }); B.next = Math.min(B.next, 60) } } else t.far = 0;
  }
  // мины наёмников
  for (let i = B.mines.length - 1; i >= 0; i--) {
    const m = B.mines[i]; if (m.team && !m.team.mem.some(e => e.st !== 'd') && bt - m.team.t0 > 600) { B.mines.splice(i, 1); continue }
    if ([...A.filter(e => e.t === 'a' && e.st !== 'd' && !e.veh), ...(P.dead ? [] : [P])].some(e => Math.abs(e.x - m.x) < 24 && Math.abs(e.y - m.y) < 24)) { boom(m.x, m.y, 80, 100, 'e'); B.mines.splice(i, 1) }
  }
  if (P.bountyT > 0) P.bountyT -= dt;
};

// броня наёмников и скорострельность по уровню
const hurt0 = window.hurt;
window.hurt = function (e, d, src) { if (e && e.merc) d *= 1 - .07 * (e.tier || 0); return hurt0.call(this, e, d, src) };
const fire0 = window.fire;
window.fire = function (e, tg, sk) {
  const c = e.cd; fire0.apply(this, arguments);
  if (e.merc && e.cd > c) e.cd *= Math.max(.5, .62 - .04 * (e.tier || 0));
};


const upd0 = window.update;
window.update = function (dt) { upd0.apply(this, arguments); B.tick(dt) };

// HUD и мир
const hud0 = window.hud;
window.hud = function () {
  hud0.apply(this, arguments);
  if (st !== 'play' || P.dead) return;
  const b = P.bounty || 0;
  const n = alive().filter(e => !e.nest).length;
  g.save();
  const label = 'НАГРАДА ЗА ВАШУ ГОЛОВУ  $' + b + (n ? ' · ЧВК ' + n : '');
  g.font = 'bold 13px Consolas';
  pnl(12, 150, g.measureText(label).width + 20, 26, .82); g.textAlign = 'left'; g.fillStyle = P.bountyT > 0 ? '#ffd23a' : '#e8c27a';
  g.fillText(label, 22, 168);
  g.restore();
};
const vis = o => Math.abs(o.x - cam.x) < W / cam.z / 2 + 40 && Math.abs(o.y - cam.y) < H / cam.z / 2 + 40;
const lab0 = window.drawLab;
window.drawLab = function () {
  lab0.apply(this, arguments);
  g.save();
  for (const m of B.mines) if (vis(m)) { g.globalAlpha = .45; g.fillStyle = '#2a2a22'; g.beginPath(); g.arc(m.x, m.y, 7, 0, 6.3); g.fill(); g.fillStyle = '#7a2a22'; g.fillRect(m.x - 1.5, m.y - 1.5, 3, 3) }
  g.globalAlpha = 1; g.strokeStyle = '#5b5238'; g.lineWidth = 6;
  for (const e of B.nests) if (vis(e)) { g.beginPath(); g.arc(e.x, e.y, 17, 0, 6.3); g.stroke() }
  g.restore();
};
})();
