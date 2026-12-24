// СЮЖЕТНЫЙ РЕЖИМ — МИССИЯ 1: «ТИШИНА В ТЕРМИНАЛЕ 2» (зачистка аэропорта).
(() => {
'use strict';
const Story = window.Story, TS = 32, api = Story.api, rr = api.rr, pick = api.pick, hyp = Math.hypot;
const tp = (x, y) => [(x + .5) * TS, (y + .5) * TS];
const CAPCOL = '#1b2a3a';

function op(S, o) { const [x, y] = tp(o.tx, o.ty); return api.addE(Object.assign({ team: 'op', x, y, a: -1.57, sp: 118, col: CAPCOL, armor: 1, w: 'famas', hp: 100, mhp: 100, ammo: 120, light: 1, gr: { frag: 0, flash: 1, gas: 1 } }, o)) }
function terr(S, kind, tx, ty, patrol, extra) {
  const [x, y] = tp(tx, ty), w = { rifle: 'ak', smg: 'smg', shotgun: 'shot', pist: 'pist', bomber: null }[kind];
  return api.addE(Object.assign({ team: 'tr', kind, name: 'Террорист', x, y, a: rr(0, 6.28), w, sp: kind === 'bomber' ? 125 : kind === 'shotgun' ? 118 : 108, col: kind === 'bomber' ? '#3a3d30' : '#1c1c1f', hp: kind === 'bomber' ? 80 : 70, mhp: 80, patrol: patrol && patrol.map(([a, b]) => tp(a, b)), ammo: 60 }, extra || {}));
}
const SHIRTS = ['#3a6ea5', '#a53a3a', '#4a8a4a', '#c9a23a', '#7a4aa5', '#cfcfcf', '#d07a3a', '#2f7f7f'];
function civ(S, tx, ty, o) { const [x, y] = tp(tx, ty); return api.addE(Object.assign({ team: 'civ', name: 'Гражданский', x, y, a: rr(0, 6.28), sp: 95, col: pick(SHIRTS), pants: pick(['#2a3040', '#3a3a3a', '#4a3a2a']), skin: pick(['#d8a888', '#c69a78', '#8d5a3a', '#e4bd9c']), hair: pick(['#2a1d14', '#6a4a22', '#caa860', '#111']), hp: 40, mhp: 40, cower: 1, panic: 1e9 }, o || {})) }
function disguised(S, tx, ty, tell, patrol) { const e = civ(S, tx, ty, { disg: 1, tell, w: 'pist', cower: 0, panic: 0, patrol: patrol && patrol.map(([a, b]) => tp(a, b)), still: !patrol, name: 'Гражданский', hp: 60, mhp: 60 }); return e }
const alive = (S, f) => S.ents.filter(e => !e.dead && !e.hidden && f(e));
const leftCount = S => alive(S, e => e.team === 'tr' || (e.disg && !e.revealed)).length;

function setup(S, Story, section) {
  S.noiseScale = 1; S.checkpoint = section;
  // тайловые координаты точек
  S.exits = [{ x: 48 * TS, y: 59 * TS }, { x: 22.5 * TS, y: 22 * TS }, { x: 67.5 * TS, y: 22 * TS }];
  S.sniperPos = { x: 85.6 * TS, y: 4.5 * TS };
  const start = section === 0 ? tp(47.5, 61) : tp(67.5, 25.5);
  S.player = op(S, { tx: 0, ty: 0, x: start[0], y: start[1], name: 'Фантом', role: 'lead', gr: null, a: -1.57 }); S.player.mag = 25; S.player.w = 'famas'; S.player.mhp = 100;
  const bx = start[0], by = start[1];
  S.cap = op(S, { team: 'cap', name: 'Скала', role: 'cmd', x: bx - 36, y: by + 40, slot: 0, mhp: 100, idleLines: ['Спокойно. Дышим ровно.', 'Не торопись, Фантом.'], gr: { frag: 1, flash: 0, gas: 0 } });
  const mates = [['Дым', -90, 60, -1], ['Бык', 90, 60, 1], ['Сова', 0, 105, 0]];
  const MROLE = { Дым: ['medic', { frag: 0, flash: 0, gas: 1 }], Бык: ['breach', { frag: 1, flash: 2, gas: 0 }], Сова: ['recon', { frag: 0, flash: 0, gas: 0 }] };
  mates.forEach((m, i) => op(S, { name: m[0], role: MROLE[m[0]][0], x: bx + m[1], y: by + m[2], slot: i + 1, idleLines: { Дым: ['Слева чисто.', 'Тихо... слишком тихо.'], Бык: ['Здесь никого.', 'Вижу чисто.'], Сова: ['Тыл чист.', 'Пока никого.'] }[m[0]], gr: MROLE[m[0]][1] }));
  S.mateBark = 0; S.flashlight = true; S.phase = section === 0 ? 'enter' : 'exit'; S.t0 = 0;
  S.stats = { hostages: 0 }; S.flags.route = S.flags.route || 'short';
  if (section === 0) { spawnInterior(S); unstick(S); S.pix = 16; S.obj = 'Войдите в терминал'; S.objSub = ''; S.script = scriptInterior; S.flags.__briefed = 0 }
  else { S.outdoorOnly = false; setupExterior(S) }
}

// никто не должен появляться внутри реквизита: ищем ближайшую свободную клетку
function unstick(S) {
  for (const e of S.ents) {
    if (e.team === 'op' || e.team === 'cap' || e.dead) continue; if (!Story.blockedBullet(e.x, e.y) && !Story.blocked(e.x, e.y, 7)) continue;
    let done = 0; for (let r = 16; r <= 128 && !done; r += 16) for (let k = 0; k < 16 && !done; k++) { const x = e.x + Math.cos(k * .3927) * r, y = e.y + Math.sin(k * .3927) * r; if (!Story.blockedBullet(x, y) && !Story.blocked(x, y, 8)) { e.x = x; e.y = y; if (e.patrol) e.patrol = null; done = 1 } }
  }
}
function spawnInterior(S) {
  // ----- зал регистрации (юг) -----
  const t1 = terr(S, 'rifle', 30, 47, [[30, 47], [40, 49], [34, 52]]); t1.zone = 'hall';
  terr(S, 'smg', 18, 44, null, { zone: 'hall' }); terr(S, 'shotgun', 55, 51, [[55, 51], [52, 47]], { zone: 'hall' });
  terr(S, 'bomber', 38, 45, [[38, 45], [30, 44], [44, 50]], { zone: 'hall' });
  // гражданские в зале регистрации (группа заложников-свидетелей)
  const cx = [12, 14, 16, 13, 15], cy = [44, 46, 44, 47, 48]; for (let i = 0; i < 4; i++) civ(S, cx[i], cy[i]);
  const dub = civ(S, 13.5, 49, { name: 'Мадам Дюбуа', talk: 1, col: '#8a4a6a', hair: '#bbb', onTalk: dubois });
  disguised(S, 16, 49, 'blood'); disguised(S, 58, 45, 'gun');
  for (let i = 0; i < 3; i++) civ(S, 72 + i * 2, 55);
  // ----- зал вылета (север) -----
  terr(S, 'rifle', 14, 30, [[14, 30], [14, 37], [24, 34]], { zone: 'dep' }); terr(S, 'rifle', 62, 31, [[62, 31], [56, 36]], { zone: 'dep' });
  terr(S, 'smg', 50, 29, [[50, 29], [44, 33]], { zone: 'dep' }); terr(S, 'shotgun', 22, 38, [[22, 38], [30, 37]], { zone: 'dep' });
  terr(S, 'pist', 66, 38, null, { zone: 'dep' });
  terr(S, 'bomber', 47, 36, [[47, 36], [52, 33], [42, 31]], { zone: 'dep' }); terr(S, 'bomber', 26, 31, [[26, 31], [30, 36]], { zone: 'dep' });
  // заложники + охрана
  const hs = [[36, 28], [38, 28], [40, 28], [36, 30], [38, 30], [40, 30]];
  hs.forEach(([x, y], i) => { const h = civ(S, x, y, { hostage: 1, col: SHIRTS[i % 8] }); if (i === 0) Object.assign(h, { name: 'Клер (стюардесса)', talk: 1, col: '#27406a', hair: '#7a3a1a', onTalk: claire }) });
  terr(S, 'rifle', 35, 32, null, { zone: 'dep', guard: 'hostage' }); terr(S, 'smg', 41, 32, null, { zone: 'dep', guard: 'hostage' });
  const ren = civ(S, 20, 31, { name: 'Месье Рено', talk: 1, col: '#6a5a40', cower: 0, panic: 0, still: 1, onTalk: renaud, hp: 50, mhp: 50 });
  disguised(S, 18, 30, 'both'); for (let i = 0; i < 3; i++) civ(S, 56 + i, 38.5);
  // ----- food court -----
  terr(S, 'smg', 75, 50, [[75, 50], [80, 52]], { zone: 'food' }); terr(S, 'rifle', 84, 46, [[84, 46], [80, 44]], { zone: 'food' });
  disguised(S, 72, 47, 'blood'); for (let i = 0; i < 3; i++) civ(S, 74 + i * 2, 53);
  // ----- пост охраны -----
  terr(S, 'smg', 76, 32, null, { zone: 'sec' }); terr(S, 'rifle', 80, 35, [[80, 35], [78, 31]], { zone: 'sec' });
  const guard = api.addE({ team: 'civ', name: 'Охранник', x: tp(74, 34)[0], y: tp(74, 34)[1], dead: 1, deadT: 5, hp: 0, col: '#2f4157', a: .5 }); guard.hidden = 0; S.civDeadSilent = guard; (S.pools || (S.pools = [])).push({ x: guard.x + 6, y: guard.y + 4, r: 12, max: 20, a: .3 }); for (let i = 0; i < 9; i++) S.blood.push({ x: guard.x + rr(-34, 10), y: guard.y + rr(-14, 18), r: rr(1.5, 4), t: 9999 });
  S.objects.push({ x: tp(75, 31.8)[0], y: tp(75, 31.8)[1], r: 70, label: 'включить камеры охраны', done: 0, hidden: 1, fn: S => { S.minimap = 1; S.flags.cams = 1; Story.sub('Фантом', 'Камеры подключены. Вижу всю картину.', '#ffe08a'); Story.sub('Дым', 'Красные точки — это они. Идеально.', '#bfe8ff'); updateObjective(S) } });
  S.trig = [
    { x: 47.5 * TS, y: 55.5 * TS, r: 90, once: 1, fn: S => hallEnter(S) },
    { x: 48.5 * TS, y: 41 * TS, r: 95, once: 1, fn: S => priorityDialog(S) },
    { x: 38 * TS, y: 33 * TS, r: 260, once: 1, fn: S => { Story.sub('Кукловод (радио)', 'А вот и заложники. Один шаг — и я решу, кто из них не улетит домой.', '#ff7a7a') } },
  ];
  S.tm = { hostageTimer: -1, execs: 0, radio1: 0, radio2: 0 };
  // стартовый брифинг
  S.briefing = 0;
}

// ---------- диалоги ----------
const D = Story.dialog;
function briefing(S) {
  D({ who: 'Капитан Лафон «Скала»', col: '#8fd', text: 'Фантом, слушай. Они вырубили все камеры терминала. Внутри люди — сколько, не знаем. Среди террористов будут те, кто выдаёт себя за пассажиров. Заходим тихо или с шумом?', choices: [
    { t: 'Тихо. Работаем по одному, огонь по моему слову.', set: { approach: 'quiet' }, next: S => ({ who: 'Скала', col: '#8fd', text: 'Принято. Бык, Сова — левая сторона. Дым — со мной. Фантом, ты ведёшь. Без нужды не стрелять — гражданских уложим только на свою голову.', done: S => startInterior(S) }) },
    { t: 'Громко. Пусть бегут на нас — меньше времени у заложников.', set: { approach: 'loud' }, next: S => ({ who: 'Скала', col: '#8fd', text: 'Рискованно, но заложникам это может помочь. Стреляем при контакте. Не лезь под пули, Фантом.', done: S => startInterior(S) }) },
    { t: 'Решайте вы, капитан.', set: { approach: 'quiet', captainDecides: 1 }, next: S => ({ who: 'Скала', col: '#8fd', text: 'Хороший ответ, сержант. Тогда тихо. Заходим.', done: S => startInterior(S) }) },
  ] });
}
function startInterior(S) {
  S.briefing = 1; const quiet = S.flags.approach !== 'loud';
  if (quiet) { S.roe = 'hold'; S.noiseScale = .5 } else { S.roe = 'free'; S.noiseScale = 1 }
  S.obj = 'Войдите в терминал и зачистите зал'; S.objSub = 'WASD — ход · мышь — прицел · ЛКМ — огонь · Q — приказы отряду · E — действие'; S.fadeDir = -1;
  Story.sub('Сова', quiet ? 'Тихо, тихо... фонари на пол.' : 'Готов шуметь.', '#bfe8ff');
}
function hallEnter(S) {
  Story.sub('Кукловод (динамики)', 'Добро пожаловать в Терминал 2, господа спецназ. Мы вас ждали.', '#ff7a7a');
  if (S.flags.approach === 'loud') for (const e of S.ents) if (e.team === 'tr' && e.zone === 'hall') { e.state = 'search'; e.sx = 48 * TS; e.sy = 54 * TS; e.searchT = 12 }
  S.obj = 'Зачистите терминал'; updateObjective(S);
}
function dubois(e, S) {
  const tip = n => ({ who: e.name, col: '#e7a', text: n });
  D({ who: e.name, col: '#e7a', text: 'Господи, вы пришли... Они в зале! Двое сидели вместе с нами, как обычные пассажиры — а потом достали оружие. Смотрите на руки: у одного кровь на рукаве, у другого пистолет за поясом.', choices: [
    { t: 'Спасибо, мадам. Идите к выходу и не оглядывайтесь.', fn: S => { e.cower = 0; e.panic = 0; e.talk = 0; e.goal = { x: 48 * TS, y: 59 * TS, exit: 1 }; S.flags.savedDubois = 1; Story.bark(e, 'Благослови вас Бог!') } },
    { t: 'Откуда вы знаете, кто из них кто?', set: { tip: 1 }, fn: S => { S.hintDisg = 1 }, next: tip('Они пришли вместе, потом один снял маску и сел среди нас. Видела, как он прятал пистолет. Берегитесь — они ждут, пока вы подойдёте близко.') },
    { t: 'Оставайтесь здесь. Не двигайтесь, пока мы не зачистим зал.', fn: S => { e.talk = 0; S.flags.keptDubois = 1 } },
  ] });
}
function claire(e, S) {
  const root = () => ({ who: e.name, col: '#7af', text: 'Слава богу! Не стреляйте, мы заложники... Они заставили нас встать на колени у гейта. Что вы хотите узнать?', choices: [
    { t: 'Сколько их осталось, и где главный?', next: { who: e.name, col: '#7af', text: 'Двое сидят в охране — взламывают системы. Главный по рации зовёт себя Кукловодом. Он не здесь. Снаружи, на лётном поле... Он что-то говорил про выход.', choices: [{ t: 'Понял. Что ещё?', next: () => root() }] } },
    { t: 'Видели кого-нибудь снаружи?', set: { knowSniper: 1 }, next: { who: e.name, col: '#7af', text: 'Да! Человек с длинным чехлом лез на башню ангара. Северо-восток, за самолётами. Я думала, это техник...', choices: [{ t: 'Это снайпер. Спасибо.', next: () => root() }] } },
    { t: 'Идите к выходу. Мы прикроем.', fn: S => { for (const h of S.ents) if (h.hostage && !h.dead) { h.cower = 0; h.panic = 0; h.goal = { x: 22.5 * TS, y: 22 * TS, exit: 1 } } e.talk = 0; S.flags.hostagesFreed = 1 } },
  ] });
  D(root());
}
function renaud(e, S) {
  D({ who: e.name, col: '#cb8', text: 'Я... я просто хочу улететь домой! Пожалуйста, не стреляйте, у меня жена в Лионе!', choices: [
    { t: 'Спокойно, месье. Идите к выходу.', fn: S => { e.cower = 0; e.still = 0; e.goal = { x: 22.5 * TS, y: 22 * TS, exit: 1 }; e.talk = 0; S.flags.respect = (S.flags.respect || 0) + 1 } },
    { t: 'Руки на голову. Медленно.', fn: S => { e.hands = 6; e.talk = 0; Story.bark(e, 'Вот, вот, смотрите — я безоружен!'); S.flags.harsh = (S.flags.harsh || 0) + 1 } },
    { t: '(молча навести оружие)', fn: S => { e.cower = 1; e.panic = 8; e.talk = 0; Story.bark(e, 'Не-не-не!'); S.flags.harsh = (S.flags.harsh || 0) + 2 } },
  ] });
}
function priorityDialog(S) {
  if (leftCount(S) > 12) { /* всё ещё много — не мешаем */ }
  D({ who: 'Скала', col: '#8fd', text: 'Фантом, развилка. Заложники в зале вылета — но если мы возьмём пост охраны, получим камеры и увидим каждого из них. Что первым?', choices: [
    { t: 'Заложники. Жизни важнее.', set: { priority: 'hostages' }, next: { who: 'Скала', col: '#8fd', text: 'Согласен. Идём прямо к гейту. Они не успеют ничего сделать.', done: S => { S.tm.hostageTimer = -1; S.obj = 'Освободите заложников в зале вылета'; updateObjective(S) } } },
    { t: 'Пост охраны. Камеры покажут их всех.', set: { priority: 'cams' }, next: { who: 'Скала', col: '#8fd', text: 'Рискованно. У нас будет минуты полторы-две, пока они ждут. Быстро и тихо.', done: S => { S.tm.hostageTimer = 170; for (const o of S.objects) o.hidden = 0; S.obj = 'Захватите пост охраны (восток)'; updateObjective(S) } } },
  ] });
}
function updateObjective(S) {
  const n = leftCount(S); S.obj = n > 0 ? 'Нейтрализуйте террористов: осталось ' + n : 'Выйдите на лётное поле (северный выход)';
  const parts = []; const hos = S.ents.filter(e => e.hostage && !e.dead && !e.hidden).length; const gu = alive(S, e => e.guard === 'hostage').length;
  if (S.ents.some(e => e.hostage)) parts.push('Заложники: ' + (gu ? 'под охраной' : S.flags.hostagesFreed ? 'эвакуируются' : 'свободны')); if (!S.minimap) parts.push('Пост охраны: ' + (S.flags.cams ? 'захвачен' : 'не взят')); else parts.push('Камеры: активны');
  parts.push('Потери среди гражданских: ' + S.civDead); S.objSub = parts.join(' · ');
}
function onKillInterior(e, src) { }

// ---------- скрипт интерьера ----------
function scriptInterior(dt) {
  const S = Story.get(); S.t0 += dt;
  if (!S.briefing && S.t0 > .9 && !S.dialog && S.pix <= 1.5 && !S.briefedStarted) { S.briefedStarted = 1; briefing(S) }
  if (S.pix > 1) { S.pix = Math.max(1, S.pix - dt * 7) }
  if (!S.briefing) return;
  // триггеры
  for (const t of S.trig || []) { if (t.done) continue; if (hyp(S.player.x - t.x, S.player.y - t.y) < t.r) { t.done = 1; t.fn(S) } }
  // скрытые объекты открываются после зачистки поста охраны
  const secLeft = alive(S, e => e.zone === 'sec').length;
  for (const o of S.objects) if (o.hidden && secLeft === 0 && !o.done) o.hidden = 0;
  for (const o of S.objects) o.vis = !o.hidden;
  // заложники: охрана убита -> свобода и разговор
  if (!S.flags.guardsDown && alive(S, e => e.guard === 'hostage').length === 0 && S.t0 > 3) {
    S.flags.guardsDown = 1; for (const h of S.ents) if (h.hostage && !h.dead) { h.cower = 0; h.panic = 0; h.goal = null; h.kneel = 0 } Story.sub('Клер', 'Они мертвы?! Подойдите, пожалуйста... я кое-что видела!', '#7af'); S.tm.hostageTimer = -1;
  }
  // казнь заложников по таймеру
  if (S.tm.hostageTimer > 0) { S.tm.hostageTimer -= dt; if (S.tm.hostageTimer <= 0 && !S.flags.guardsDown) { const h = S.ents.find(x => x.hostage && !x.dead && x.name !== 'Клер (стюардесса)'); if (h) { api.kill(h, null); S.flags.hostageLost = (S.flags.hostageLost || 0) + 1; Story.sub('Кукловод (радио)', 'Я предупреждал. Один выстрел — один билет в никуда.', '#ff7a7a'); S.shake = 10 } S.tm.hostageTimer = 80 } }
  // репликa радио по ходу боя
  const left = leftCount(S);
  if (left > 0 && !alive(S, e => e.team === 'tr').length) for (const e of alive(S, e => e.disg && !e.revealed)) Story.reveal(e);
  if (!S.tm.radio1 && left <= 12 && S.kills > 3) { S.tm.radio1 = 1; Story.sub('Кукловод (радио)', 'Быстро работаете, сержант. Но терминал — это лишь разминка.', '#ff7a7a') }
  if (!S.tm.radio2 && left <= 4 && S.kills > 10) { S.tm.radio2 = 1; Story.sub('Кукловод (радио)', 'Остались последние. Ну, давайте посмотрим, как вы выйдете наружу.', '#ff7a7a') }
  if (S.t0 % 1 < dt) updateObjective(S);
  // чисто
  if (left === 0 && S.phase === 'enter') { S.phase = 'clear'; S.checkpoint = 0; Story.sub('Скала', 'Терминал чист. Хорошая работа, группа. Выходим на лётное поле — северный выход, восточная дверь.', '#8fd'); S.exitTrig = { x: 67.5 * TS, y: 25.2 * TS, r: 70 } }
  if (S.phase === 'clear' && hyp(S.player.x - S.exitTrig.x, S.player.y - S.exitTrig.y) < S.exitTrig.r && !S.dialog) { S.phase = 'door'; routeDialog(S) }
  if (S.phase === 'clear' || S.phase === 'enter') { S.obj = left > 0 ? 'Нейтрализуйте террористов: осталось ' + left : 'Выйдите на лётное поле (северный выход, восток)' }
  if (S.phase === 'clear') { S.objSub = 'Дверь на лётное поле — на севере, правее центра' }
  // дымы/подсказка маркеров
}
function routeDialog(S) {
  D({ who: 'Скала', col: '#8fd', text: 'Фантом, дверь. Снаружи самолёты, техника, ангар вдалеке — а Кукловод сказал «выход». Оттуда нас ждут. Какой маршрут до полицейского оцепления на западе?', choices: [
    { t: 'Короткий — вдоль трапа и тележек. Быстрее, но открыто.', set: { route: 'short' }, next: { who: 'Скала', col: '#8fd', text: 'Быстро — значит рискованно. Я пойду первым, прикрою вас. Двигаемся.', done: S => beginExterior(S) } },
    { t: 'Длинный — под фюзеляжами. Больше укрытий, больше времени.', set: { route: 'long' }, next: { who: 'Скала', col: '#8fd', text: 'Разумно. Держимся за техникой. Я первый. Двигаемся.', done: S => beginExterior(S) } },
    { t: 'Использовать газ как завесу и пробежать.', set: { route: 'gas' }, fn: S => { S.gr.gas = Math.max(0, S.gr.gas - 1) }, next: { who: 'Скала', col: '#8fd', text: 'Дым — не броня, но снайперу тяжелее целиться. Бросим газ у двери. Идём!', done: S => beginExterior(S) } },
  ] });
}

// ---------- лётное поле, снайпер ----------
function beginExterior(S) {
  S.phase = 'out'; S.cap.x = 67.5 * TS; S.cap.y = 24.6 * TS; S.cap.a = -1.57; S.checkpoint = 0;
  // Скала выходит первым — выстрел снайпера
  S.out = { t: 0, stage: 0 }; S.script = scriptOut; S.roe = 'hold'; S.order = 'hold'; for (const e of S.ents) if (e.team === 'op' && e !== S.player) { e.hx = e.x; e.hy = e.y } if (S.flags.route === 'gas') { S.gas.push({ x: 66 * TS, y: 21 * TS, r: 130, t: 18 }) }
  S.obj = 'Выйдите вслед за капитаном'; S.objSub = '';
}
function scriptOut(dt) {
  const S = Story.get(); S.out.t += dt; const c = S.cap, o = S.out;
  if (o.stage === 0) { c.a = -1.57; c.y -= 70 * dt; c.moving = 1; if (c.y < 21.2 * TS) { o.stage = 1; o.t = 0; S.cap.say = '' } }
  else if (o.stage === 1 && o.t > .7) { // выстрел
    o.stage = 2; o.t = 0; S.sniperFire = S.time; Story.sfx('snipe'); S.shake = 12; c.hp = 55; c.down = 1; c.holdPos = 0; S.blood.push({ x: c.x, y: c.y, r: 7, t: 30 }); S.blood.push({ x: c.x + 10, y: c.y + 6, r: 5, t: 30 }); Story.sub('Скала', 'Аргх! Снайпер! Фантом... я ранен!', '#8fd');
    S.sniperGlint = 2.5;
  } else if (o.stage === 2 && o.t > 1.4) { o.stage = 3; Story.sub('Сова', 'Капитан ранен! Всем назад в дверь, не высовываться!', '#bfe8ff'); S.sniperGlint = 99; S.obj = 'Донесите капитана до полицейского заслона на западе'; S.objSub = 'E — взять капитана · укрытия: самолёты, тележки, техника' }
  else if (o.stage === 3 && o.t > 1.2) { o.stage = 4; S.phase = 'snipe'; S.checkpoint = 1; S.script = scriptSnipe; S.sniper = { cd: 3, tel: 0, target: null }; setupSnipeFx(S) }
}
function setupExterior(S) {
  S.phase = 'snipe'; S.checkpoint = 1; S.cap.x = 67.5 * TS; S.cap.y = 21.2 * TS; S.cap.hp = 55; S.cap.down = 1; S.cap.a = -1.3;
  S.player.x = 67.5 * TS; S.player.y = 23.6 * TS; S.player.a = -1.57; for (const e of S.ents) if (e.team === 'op' && e !== S.player) { e.x = 66 * TS + rr(-40, 40); e.y = 24.6 * TS + rr(0, 30); e.hx = e.x; e.hy = e.y }
  S.order = 'follow'; S.roe = 'hold'; S.sniper = { cd: 2.5, tel: 0, target: null }; S.script = scriptSnipe; S.obj = 'Донесите капитана до полицейского заслона на западе'; S.objSub = 'E — взять капитана · укрытия: самолёты, тележки, техника'; S.sniperGlint = 99; setupSnipeFx(S); S.pix = 14;
}
const COVERS = [[59.2, 20.4], [47.4, 20.2], [36.8, 20.7], [27.6, 20.2], [19.8, 20.7]];
const FINAL = { x: 11.6 * TS, y: 19.8 * TS };
function setupSnipeFx(S) {
  for (const e of S.ents) if (e.team === 'op' && e !== S.player) { e.immortal = 1 } S.drawWorldFx = c => {
    const t = S.time; // блик снайпера
    const sp = S.sniperPos; if (S.sniperGlint) { const k = (Math.sin(t * 14) + 1) / 2; c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,255,220,${.55 + k * .4})`; c.beginPath(); c.arc(sp.x, sp.y, 7 + k * 5, 0, 7); c.fill(); c.strokeStyle = `rgba(255,250,210,${.5 + k * .4})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(sp.x - 22, sp.y); c.lineTo(sp.x + 22, sp.y); c.moveTo(sp.x, sp.y - 22); c.lineTo(sp.x, sp.y + 22); c.stroke(); c.restore() }
    if (S.sn && S.sn.tel > 0 && S.sn.tgt) { const tg = S.sn.tgt; c.strokeStyle = `rgba(255,40,40,${.25 + (1 - S.sn.tel / S.sn.telMax) * .5})`; c.lineWidth = 1; c.setLineDash([6, 8]); c.beginPath(); c.moveTo(sp.x, sp.y); c.lineTo(tg.x, tg.y); c.stroke(); c.setLineDash([]); c.fillStyle = '#f33'; c.beginPath(); c.arc(tg.x, tg.y, 5, 0, 7); c.fill() }
    // маркер следующего укрытия
    const nx = nextCover(S); if (nx) { c.save(); c.fillStyle = 'rgba(120,255,160,.9)'; const bob = Math.sin(t * 4) * 3; c.beginPath(); c.moveTo(nx.x, nx.y - 34 + bob); c.lineTo(nx.x - 9, nx.y - 48 + bob); c.lineTo(nx.x + 9, nx.y - 48 + bob); c.fill(); c.restore() }
  };
  S.drawHud = (c, w, h) => {
    if (S.phase !== 'snipe') return; const sp = S.sniperPos, vx = (sp.x - S.cam.x) * S.z + w / 2, vy = (sp.y - S.cam.y) * S.z + h / 2;
    if (S.sn && S.sn.tel > 0 && (vx < 30 || vx > w - 30 || vy < 30 || vy > h - 30)) { const a = Math.atan2(vy - h / 2, vx - w / 2), ex = w / 2 + Math.cos(a) * (Math.min(w, h) / 2 - 50), ey = h / 2 + Math.sin(a) * (Math.min(w, h) / 2 - 50); c.save(); c.translate(ex, ey); c.rotate(a); c.fillStyle = `rgba(255,50,50,${.55 + Math.sin(S.time * 18) * .4})`; c.beginPath(); c.moveTo(18, 0); c.lineTo(-10, -12); c.lineTo(-10, 12); c.fill(); c.restore(); c.fillStyle = '#f66'; c.font = '12px Consolas'; c.textAlign = 'center'; c.fillText('СНАЙПЕР', ex, ey + 28); c.textAlign = 'left' }
    const d = Math.hypot(S.player.x - FINAL.x, S.player.y - FINAL.y) / TS | 0; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(w / 2 - 130, 14, 260, 26); c.fillStyle = '#7fe0a0'; c.font = '13px Consolas'; c.textAlign = 'center'; c.fillText('До заслона: ' + d + ' м · капитан: ' + Math.max(0, S.cap.hp | 0) + '%', w / 2, 32); c.textAlign = 'left';
  };
}
function nextCover(S) { const pl = S.player; if (S.phase !== 'snipe') return null; let best = null; for (const [tx, ty] of COVERS) { const p = { x: tx * TS, y: ty * TS }; if (p.x < pl.x - 40) { if (!best || p.x > best.x) best = p } } return best || FINAL }
function scriptSnipe(dt) {
  const S = Story.get(); S.t0 += dt; const pl = S.player, sn = S.sn = S.sn || { cd: 3, tel: 0, telMax: .8, tgt: null }; S.sniper = sn;
  if (S.pix > 1) S.pix = Math.max(1, S.pix - dt * 7);
  const know = !!S.flags.knowSniper; sn.telMax = know ? 1.15 : .7; const interval = S.flags.route === 'long' ? 2.9 : 2.25;
  const sp = S.sniperPos;
  // цели: игрок (и капитан, когда его несут — тот же человек)
  if (sn.tel > 0) {
    sn.tel -= dt; if (sn.tel <= 0) {
      Story.sfx('snipe', sp.x, sp.y); S.shake = 6; const tg = sn.tgt; sn.cd = interval + Math.random() * .6;
      // снайпер стреляет в точку цели с малым разбросом; укрытия блокируют пулю
      const a = Math.atan2(tg.y - sp.y, tg.x - sp.x) + (Math.random() - .5) * .006; let hit = null, d = 0; const range = 2600; const dx = Math.cos(a), dy = Math.sin(a);
      while (d < range) { d += 8; const x = sp.x + dx * d, y = sp.y + dy * d; if (Story.blocked && Story.blockedBullet && Story.blockedBullet(x, y)) { S.sparks.push({ x, y, t: .3 }); S.parts.push({ x, y, vx: -dx * 40, vy: -dy * 40, t: .5, c: '#aaa', s: 3 }); hit = 'cover'; break } if (Math.hypot(x - pl.x, y - pl.y) < 14) { hit = 'player'; break } if (!S.carrying && S.cap.down && Math.hypot(x - S.cap.x, y - S.cap.y) < 14) { hit = 'cap'; break } }
      S.tracers.push({ x1: sp.x, y1: sp.y, x2: sp.x + dx * Math.min(d, 2000), y2: sp.y + dy * Math.min(d, 2000), t: .12, c: '#ffe0b0' }); S.sniperGlint = 1.5;
      if (hit === 'player') { api.hurt(pl, 34, null); if (S.carrying && Math.random() < .35) { S.cap.hp -= 12; Story.sub('Скала', 'Аргх... держись, Фантом...', '#8fd') } }
      else if (hit === 'cap') api.hurt(S.cap, 28, null);
    }
  } else {
    sn.cd -= dt; const sees = Story.los(sp.x, sp.y, pl.x, pl.y, 2600) && pl.x < 70 * TS && pl.y < 24 * TS;
    if (sn.cd <= 0 && sees && !S.dialog) { sn.tel = sn.telMax; sn.tgt = { x: pl.x, y: pl.y }; S.sniperGlint = 99; Story.sfx('beep') }
    else if (sn.cd <= 0 && !sees) sn.cd = .25;
    if (sn.tel > 0 && sn.tgt) { sn.tgt.x += (pl.x - sn.tgt.x) * Math.min(1, dt * 3); sn.tgt.y += (pl.y - sn.tgt.y) * Math.min(1, dt * 3) }
  }
  if (S.out) { }
  // мёртвые не должны мешать; отряд следует
  S.order = S.order === 'hold' ? 'follow' : S.order;
  if (S.t0 > 8 && !S.flags.__hint1) { S.flags.__hint1 = 1; Story.sub('Дым', 'Бегом от укрытия к укрытию! Он целится по красному лучу!', '#bfe8ff') }
  // победа
  if (S.carrying && Math.hypot(pl.x - FINAL.x, pl.y - FINAL.y) < 90) { endMission(S) }
  if (S.fail) return;
  if (S.cap.hp < 22 && !S.flags.__low) { S.flags.__low = 1; Story.sub('Дым', 'У капитана пульс падает! Быстрее!', '#bfe8ff') }
}
function endMission(S) {
  S.script = null; S.carrying = 0; S.phase = 'end'; S.cap.down = 1; S.cap.x = FINAL.x + 30; S.cap.y = FINAL.y; S.menuOpen = 1;
  S.noRegen = 1; const g = Story.get(); const copCol = '#2c4a9a';
  const com = Story.api.addE({ team: 'cop', name: 'Комиссар Годен', x: FINAL.x - 70, y: FINAL.y - 20, a: 0, col: copCol, hp: 100, mhp: 100, immortal: 1 }); const med = Story.api.addE({ team: 'cop', name: 'Ирен (медик)', x: FINAL.x - 40, y: FINAL.y + 30, a: 0, col: '#d8dde0', hp: 100, mhp: 100, immortal: 1 });
  const grade = (S.civKilled === 0 ? 2 : S.civKilled < 3 ? 1 : 0) + (S.flags.hostageLost ? 0 : 1) + ((S.leaked || 0) === 0 ? 1 : 0); S.grade = grade;
  D({ who: 'Комиссар Годен', col: '#8af', text: 'Стойте, не стреляйте — свои! Господи, это капитан Лафон? Ирен, носилки!', done: S => { }, choices: [
    { t: 'Снайпер на башне ангара, северо-восток. Не высовывайтесь.', fn: S => { S.flags.reportedSniper = 1 }, next: nxt1 },
    { t: 'Капитан потерял много крови. Спасите его.', fn: S => { S.flags.askedMedic = 1 }, next: nxt1 },
    { t: '(молча передать капитана медикам)', next: nxt1 },
  ] });
  function nxt1(S) { return { who: 'Ирен (медик)', col: '#ddd', text: S.flags.reportedSniper ? 'Держим его. Пулевое в плечо и бок — жить будет, если не опоздаем. Ваш рапорт про снайпера уже ушёл на крышу — нас прикроют.' : 'Давление падает, но он стабилен. Ещё минут десять — и было бы поздно. Вы его вытащили, сержант.', choices: [{ t: 'Он обязан выжить, Ирен.', next: nxt2 }, { t: 'Кукловод ещё на свободе.', next: nxt2, fn: S => { S.flags.vowRevenge = 1 } }] } }
  function nxt2(S) { return { who: 'Комиссар Годен', col: '#8af', text: S.flags.vowRevenge ? 'Мы его найдём. Это лишь первая точка — по нашим данным, у него в Париже есть ещё. Отдохните, Фантом. Скоро вы нам понадобитесь снова.' : 'Хорошая работа, группа. Но если это лишь начало — завтра нам понадобится вся ваша выдержка.', done: S => Story.cutscene.play(() => showResult(S), 'outro') } }
}
function showResult(S) {
  S.menuOpen = 1; const rating = ['С', 'B', 'A', 'A', 'S'][Math.min(4, S.grade)]; let el = document.getElementById('sty'); if (!el) { el = document.createElement('div'); el.id = 'sty'; document.body.appendChild(el) }
  el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(620px,92vw);background:rgba(6,10,16,.96);border:1px solid #8aa;border-radius:10px;padding:26px 30px;color:#e8eef2;font:15px Consolas,monospace;z-index:30;text-align:center;display:block';
  const lines = [`Террористов нейтрализовано: <b>${S.kills}</b>`, `Гражданских погибло: <b>${S.civDead}</b> (по вашей вине: ${S.civKilled})`, `Заложники: <b>${S.flags.hostageLost ? 'есть жертва' : S.flags.hostagesFreed ? 'все освобождены' : 'освобождены'}</b>`, `Пост охраны: <b>${S.flags.cams ? 'взят, камеры подключены' : 'пропущен'}</b>`, `Террористов ушло под видом гражданских: <b>${S.leaked || 0}</b>`, `Бойцов спасено от гибели: <b>${S.flags.saved || 0}</b>`, `Капитан Лафон: <b>жив</b> (${Math.max(1, S.cap.hp | 0)}%)`, `Маршрут: <b>${{ short: 'короткий', long: 'длинный', gas: 'под газовой завесой' }[S.flags.route]}</b>`];
  el.innerHTML = `<div style="font-size:12px;color:#8aa;letter-spacing:3px">МИССИЯ 1 ВЫПОЛНЕНА</div><div style="font-size:26px;margin:6px 0 12px">ТИШИНА В ТЕРМИНАЛЕ 2</div><div style="text-align:left;line-height:1.7">${lines.join('<br>')}</div><div style="font-size:34px;margin:14px 0;color:#ffe08a">Оценка: ${rating}</div><div style="color:#9ab;margin-bottom:14px">Продолжение следует… Следующая миссия — скоро.</div><div id="stmenu" style="padding:9px;border:1px solid #6a7f93;cursor:pointer">В главное меню</div>`;
  document.getElementById('stmenu').onclick = () => { el.style.display = 'none'; Story.stop() };
}

Story.missions[0] = { name: 'Тишина в терминале 2', setup };
Story.start = function () { Story.cutscene.play(() => Story.begin(0, 0, {})) };
Story.startNoCut = function () { Story.begin(0, 0, {}) };
})();
