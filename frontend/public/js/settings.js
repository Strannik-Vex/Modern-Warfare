// Единые настройки: общая громкость, графика, кровь, сложность, управление, интерфейс, данные.
// Хранится в mwfS (синхронизируется с аккаунтом) под ключом PR.
(() => {
'use strict';
const DEF = { vol: 1, mute: 0, blood: 2, shake: 1, bright: 1, fps: 0, ui: 1, ff: 1, diff: 1, subs: 1, hud: 1, vib: 1 };
const read = () => { try { return JSON.parse(localStorage.mwfS || '{}') } catch (e) { return {} } };
const PREF = window.PREF = Object.assign({}, DEF, read().PR);
const persist = () => { const o = read(); o.PR = PREF; try { localStorage.mwfS = JSON.stringify(o) } catch (e) { } };
// --- общая громкость: все звуки идут через мастер-узел
const masters = new Map(), origConnect = AudioNode.prototype.connect;
const level = () => PREF.mute ? 0 : PREF.vol;
AudioNode.prototype.connect = function (d, ...a) {
  if (window.AudioDestinationNode && d instanceof AudioDestinationNode) { let m = masters.get(d.context); if (!m) { m = d.context.createGain(); m.gain.value = level(); origConnect.call(m, d); masters.set(d.context, m) } return origConnect.call(this, m, ...a) }
  return origConnect.call(this, d, ...a);
};
// --- применение
function apply() {
  const r = document.documentElement.style; r.setProperty('--ui', PREF.ui); r.setProperty('--br', PREF.bright);
  for (const m of masters.values()) m.gain.value = level();
  fpsBox();
}
let fb, fr = 0, ft = performance.now(), fn = 0;
function fpsBox() {
  if (PREF.fps && !fb) { fb = document.createElement('div'); fb.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:80;background:#000a;color:#7fc66a;font:12px monospace;padding:2px 7px;border-radius:5px;pointer-events:none'; document.body.appendChild(fb); const tick = n => { fn++; if (n - ft > 500) { fb.textContent = Math.round(fn * 1000 / (n - ft)) + ' FPS'; fn = 0; ft = n } fr = requestAnimationFrame(tick) }; fr = requestAnimationFrame(tick) }
  if (!PREF.fps && fb) { cancelAnimationFrame(fr); fb.remove(); fb = null }
}
const set = (k, v) => { PREF[k] = v; persist(); apply() };
addEventListener('DOMContentLoaded', apply); apply();

// --- интерфейс
const E = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) a === 'class' ? e.className = v : a.startsWith('on') ? e[a] = v : e.setAttribute(a, v); k.flat().forEach(c => e.append(c)); return e };
const row = (l, hint, ctl) => E('div', { class: 'mw-row' }, E('div', { class: 'l' }, l, hint ? E('small', {}, hint) : ''), E('div', { class: 'c' }, ctl));
const slider = (k, min, max, step, fmt = v => Math.round(v * 100) + '%', obj = PREF, on = set) => { const v = E('span', { class: 'v' }, fmt(obj[k])); const i = E('input', { type: 'range', min, max, step, value: obj[k], oninput: () => { v.textContent = fmt(+i.value); on(k, +i.value) } }); return [i, v] };
const toggle = (k, obj = PREF, on = set) => E('input', { type: 'checkbox', class: 'mw-sw', checked: !!obj[k], onchange: e => on(k, e.target.checked ? 1 : 0) });
const choice = (k, opts, obj = PREF, on = set) => E('select', { onchange: e => on(k, isNaN(+e.target.value) ? e.target.value : +e.target.value) }, opts.map(([v, n]) => E('option', { value: v, selected: obj[k] == v }, n)));
const head = t => E('div', { class: 'mw-h' }, t);
const CS = () => { try { return (0, eval)('S') } catch (e) { return null } }, CKB = () => { try { return (0, eval)('KB') } catch (e) { return null } }, CKN = () => { try { return (0, eval)('KN') } catch (e) { return {} } };
const csSet = (k, v) => { const s = CS(); if (!s) return; s[k] = v; if (k === 'gfx') { try { s.npc = (0, eval)('GF')[v].npc } catch (e) { } } try { (0, eval)('saveS')() } catch (e) { } persist() };
const dl = (name, text) => { const a = E('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); a.remove() };
const KEYS = ['mwfS', 'mwfSave', 'mwfGun', 'mwfDev'];

const TABS = {
  'Управление': box => { const kb = CKB(), kn = CKN(); box.append(head('Устройство'),
      row('Тип устройства', 'ПК — клавиатура и мышь, телефон — сенсорное управление', E('button', { onclick: () => { close(); window.devSelect && devSelect(1) } }, (window.DEV === 'mob' ? '📱 Телефон' : '🖥 ПК') + ' — сменить')),
      row('Вибрация (телефон)', '', toggle('vib')), head('Клавиши классического режима'), E('div', { class: 'mw-note' }, 'Нажмите кнопку, затем нужную клавишу. В сюжете: WASD, ЛКМ — огонь, ПКМ — прицел, E — действие, Q — приказы, F — фонарь, H — аптечка, R — перезарядка.'));
    if (kb) for (const k of Object.keys(kb)) { const b = E('button', { class: 'mw-kb', onclick: () => { try { (0, eval)('rebind=' + JSON.stringify(k)) } catch (e) { } b.textContent = '…нажмите клавишу' } }, kb[k].replace('Key', '').replace('Digit', '')); box.append(row(kn[k] || k, '', b)) }
    box.append(E('div', { style: 'margin-top:10px' }, E('button', { onclick: () => { try { Object.assign(kb, { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', reload: 'KeyR', use: 'KeyE', pick: 'KeyF', gren: 'KeyG', swap: 'KeyQ', inv: 'Tab', map: 'KeyM', quests: 'KeyJ', crouch: 'KeyC', prone: 'ControlLeft', sprint: 'ShiftLeft', build: 'KeyB', nv: 'KeyN', light: 'Backquote' }); (0, eval)('saveS')() } catch (e) { } open(tab) } }, 'Сбросить клавиши по умолчанию'))) },
  'Графика': box => { const s = CS(); box.append(head('Качество'),
      row('Пресет графики', 'Влияет на число активных NPC и детализацию', choice('gfx', [['low', 'Низкая'], ['med', 'Средняя'], ['high', 'Высокая']], s || {}, csSet)),
      row('Лимит FPS', '', choice('fps', [[30, '30'], [60, '60'], [120, '120']], s || {}, csSet)),
      row('Частицы и эффекты', 'Дым, искры, гильзы', toggle('part', s || {}, csSet)),
      row('Дальность прорисовки', '', slider('draw', .5, 1.3, .1, v => v.toFixed(1), s || { draw: 1 }, csSet)),
      row('Активные NPC', 'Меньше — быстрее на слабых устройствах', slider('npc', 10, 120, 5, v => v, s || { npc: 60 }, csSet)),
      head('Картинка'),
      row('Яркость', '', slider('bright', .6, 1.5, .05)),
      row('Тряска камеры', 'Взрывы и попадания', slider('shake', 0, 1, .1)),
      row('Кровь и расчленёнка', 'Брызги, раны, лужи в игре и роликах', choice('blood', [[0, 'Выключено'], [1, 'Умеренно'], [2, 'Реалистично'], [3, 'Максимум']])),
      row('Счётчик FPS', '', toggle('fps')),
      row('Полный экран', '', E('button', { onclick: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }) }, 'Переключить'))) },
  'Звук': box => box.append(head('Громкость'),
      row('Общая громкость', 'Эффекты, музыка и ролики', slider('vol', 0, 1, .05)),
      row('Без звука', '', toggle('mute')), E('div', { class: 'mw-note' }, 'Реплики персонажей показываются субтитрами — отдельно их можно отключить на вкладке «Геймплей».')),
  'Геймплей': box => box.append(head('Сюжетный режим'),
      row('Сложность', 'Влияет на урон по игроку', choice('diff', [[0, 'Лёгкая (−40% урона)'], [1, 'Обычная'], [2, 'Сложная (+35%)'], [3, 'Реализм (+80%)']])),
      row('Огонь по своим', 'Ваши пули могут ранить союзников', toggle('ff')),
      row('Субтитры и подсказки', 'Реплики и системные сообщения', toggle('subs')),
      row('Компас и указатель урона', '', toggle('hud'))),
  'Интерфейс': box => box.append(head('Оформление'),
      row('Масштаб интерфейса', 'Меню, панели, окна', slider('ui', .8, 1.4, .05)),
      E('div', { class: 'mw-note' }, 'Масштаб применяется ко всем меню и окнам. Игровое поле масштабируется колесом мыши / щипком как раньше.')),
  'Аккаунт и данные': box => { const u = window.MWF && MWF.user && MWF.user(); box.append(head('Аккаунт'),
      row(u ? 'Вы вошли как ' + u : 'Вы не вошли', 'Сохранения и настройки синхронизируются с сервером', u ? E('button', { onclick: () => MWF.logout() }, 'Выйти') : E('span')),
      head('Данные'),
      row('Экспорт', 'Скачать сохранения и настройки файлом', E('button', { onclick: () => { const o = {}; KEYS.forEach(k => localStorage[k] && (o[k] = localStorage[k])); dl('mwf-save.json', JSON.stringify(o, null, 1)) } }, 'Скачать')),
      row('Импорт', 'Загрузить ранее сохранённый файл', E('button', { onclick: () => { const i = E('input', { type: 'file', accept: '.json', onchange: async () => { try { const o = JSON.parse(await i.files[0].text()); KEYS.forEach(k => typeof o[k] === 'string' && (localStorage[k] = o[k])); location.reload() } catch (e) { alert('Неверный файл') } } }); i.click() } }, 'Выбрать файл')),
      row('Сбросить сюжет и оружие', 'Настройки останутся', E('button', { onclick: () => { if (confirm('Удалить прогресс сюжета и купленное оружие?')) { localStorage.removeItem('mwfSave'); localStorage.removeItem('mwfGun'); location.reload() } } }, 'Сбросить')),
      row('Сбросить все настройки', '', E('button', { onclick: () => { if (confirm('Вернуть настройки по умолчанию?')) { Object.assign(PREF, DEF); persist(); apply(); open(tab) } } }, 'Вернуть по умолчанию'))) },
  'Поддержка': box => box.append(head('Помогите улучшить игру'), E('div', { class: 'mw-note' }, 'Напишите, что добавить или исправить. Идеи других игроков можно поддержать голосом — самые популярные попадают в план.'),
      E('button', { onclick: () => { close(); window.Support && Support.open() } }, '💡 Открыть предложения и поддержку'))
};
let ov, tab = 'Управление', back = null;
function close() { if (ov) { ov.remove(); ov = null; removeEventListener('keydown', onKey, true) } }
function onKey(e) { if (e.code === 'Escape') { const r = (() => { try { return (0, eval)('rebind') } catch (x) { return null } })(); if (r) return; e.stopImmediatePropagation(); e.preventDefault(); done() } }
function done() { close(); if (back) return back(); try { const stt = (0, eval)('st'); if (stt === 'pause') pauseM(); else menu() } catch (e) { } }
function open(t, cb) {
  if (cb !== undefined) back = cb; if (t) tab = t; close();
  const pg = E('div', { class: 'mw-pg' }), tabs = E('div', { class: 'mw-tabs' }, Object.keys(TABS).map(n => E('button', { class: n === tab ? 'on' : '', onclick: () => open(n) }, n)));
  ov = E('div', { class: 'mw-ov' }, E('div', { class: 'mw-win' }, E('div', { class: 'mw-top' }, E('h2', {}, 'Настройки'), E('button', { class: 'mw-x', onclick: done }, '✕')), E('div', { class: 'mw-body' }, tabs, pg)));
  for (const t of ['keydown', 'keyup']) ov.addEventListener(t, e => { if (!(() => { try { return (0, eval)('rebind') } catch (x) { return null } })()) e.stopPropagation() });
  document.body.append(ov); addEventListener('keydown', onKey, true); TABS[tab](pg);
}
window.MWSet = { open, close, PREF, set, DEF };
// классика: «Настройки» из меню/паузы открывают это окно
window.settings = () => open();
})();
