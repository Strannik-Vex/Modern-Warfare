// Поддержка и предложения: лента идей с голосами, форма обращения, статусы и ответы разработчиков.
(() => {
'use strict';
const KINDS = { idea: ['💡', 'Идея'], bug: ['🐞', 'Ошибка'], balance: ['⚖️', 'Баланс'], content: ['🎯', 'Контент'], other: ['💬', 'Другое'] };
const STAT = { new: ['Новое', '#9aa58a'], planned: ['В плане', '#6fb4e8'], progress: ['В работе', '#e0b84a'], done: ['Сделано', '#7fc66a'], declined: ['Отклонено', '#e06a5a'] };
const E = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) a === 'class' ? e.className = v : a.startsWith('on') ? e[a] = v : e.setAttribute(a, v); k.flat().forEach(c => e.append(c)); return e };
const api = (p, m, b) => window.MWF ? MWF.api(p, m, b) : Promise.reject(new Error('Нет связи с сервером'));
let ov, state = { sort: 'top', kind: '', mine: 0, items: [], admin: false, loading: 0, err: '' };

function close() { if (ov) { ov.remove(); ov = null; removeEventListener('keydown', onKey, true) } }
function onKey(e) { if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close() } }
const when = s => new Date(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

async function load() {
  state.loading = 1; state.err = ''; render();
  try { const q = new URLSearchParams({ sort: state.sort }); if (state.kind) q.set('kind', state.kind); if (state.mine) q.set('mine', 1); const r = await api('/feedback?' + q); state.items = r.items; state.admin = r.admin } catch (e) { state.err = e.message }
  state.loading = 0; render();
}
function card(f) {
  const [ic, kn] = KINDS[f.kind] || KINDS.other, [sn, sc] = STAT[f.status] || STAT.new, loggedIn = window.MWF && MWF.tok();
  const vb = E('button', { class: f.voted ? 'on' : '', title: loggedIn ? 'Поддержать' : 'Войдите, чтобы голосовать', disabled: !loggedIn, onclick: async () => { try { const r = await api(`/feedback/${f.id}/vote`, 'POST'); f.voted = r.voted; f.votes = r.votes; render() } catch (e) { state.err = e.message; render() } } }, '▲');
  const c = E('div', { class: 'mw-card', style: 'display:flex' }, E('div', { class: 'mw-vote' }, vb, E('b', {}, f.votes)),
    E('div', { style: 'flex:1;min-width:0' },
      E('div', {}, E('b', {}, f.title), ' ', E('span', { class: 'mw-badge', style: `color:${sc}` }, sn), ' ', E('span', { class: 'mw-badge', style: 'color:var(--dim)' }, ic + ' ' + kn)),
      E('div', { style: 'white-space:pre-wrap;margin:6px 0;word-break:break-word' }, f.body),
      f.reply ? E('div', { style: 'border-left:3px solid var(--acc);padding:4px 10px;margin:6px 0;background:rgba(209,184,74,.08)' }, E('b', { style: 'color:var(--acc)' }, 'Ответ разработчиков: '), f.reply) : '',
      E('small', { style: 'color:var(--dim)' }, `${f.author}${f.mine ? ' (вы)' : ''} · ${when(f.created_at)}`)));
  if (state.admin) { const sel = E('select', {}, Object.entries(STAT).map(([k, v]) => E('option', { value: k, selected: f.status === k }, v[0]))), rp = E('input', { placeholder: 'Ответ игрокам', value: f.reply || '', style: 'width:55%' });
    c.lastChild.append(E('div', { style: 'margin-top:6px' }, sel, rp, E('button', { onclick: async () => { try { await api('/admin/feedback/' + f.id, 'PATCH', { status: sel.value, reply: rp.value }); load() } catch (e) { state.err = e.message; render() } } }, 'Сохранить'))) }
  return c;
}
function form() {
  const kind = E('select', {}, Object.entries(KINDS).map(([k, v]) => E('option', { value: k }, v[0] + ' ' + v[1]))), title = E('input', { placeholder: 'Коротко: что добавить или исправить', maxlength: 80, style: 'width:100%;box-sizing:border-box' }),
    body = E('textarea', { placeholder: 'Подробности: что должно происходить, где сейчас неудобно, как воспроизвести ошибку…', maxlength: 2000, rows: 5, style: 'width:100%;box-sizing:border-box;resize:vertical' }), contact = E('input', { placeholder: 'Контакт для ответа (необязательно)', maxlength: 80, style: 'width:100%;box-sizing:border-box' }), msg = E('div', { class: 'mw-note' });
  const send = E('button', { onclick: async () => { send.disabled = true; msg.textContent = ''; try { await api('/feedback', 'POST', { kind: kind.value, title: title.value, body: body.value, contact: contact.value }); title.value = body.value = ''; msg.style.color = 'var(--ok)'; msg.textContent = 'Спасибо! Обращение отправлено.'; state.sort = 'new'; load() } catch (e) { msg.style.color = 'var(--bad)'; msg.textContent = e.message } send.disabled = false } }, 'Отправить');
  if (!(window.MWF && MWF.tok())) return E('div', { class: 'mw-note' }, 'Чтобы отправить предложение или проголосовать, войдите в аккаунт (кнопка «Выйти» → вход).');
  return E('div', { class: 'mw-card' }, E('div', { class: 'mw-h', style: 'margin-top:0' }, 'Новое обращение'), kind, title, body, contact, E('div', {}, send, msg));
}
function render() {
  if (!ov) return; const pg = ov.querySelector('.mw-pg'), top = ov.querySelector('.mw-tabs'); pg.replaceChildren(); top.replaceChildren();
  const tabBtn = (t, on, f) => E('button', { class: on ? 'on' : '', onclick: f }, t);
  top.append(tabBtn('🔥 Популярные', state.sort === 'top' && !state.mine, () => { state.sort = 'top'; state.mine = 0; load() }), tabBtn('🆕 Новые', state.sort === 'new' && !state.mine, () => { state.sort = 'new'; state.mine = 0; load() }), tabBtn('👤 Мои', !!state.mine, () => { state.mine = 1; state.sort = 'new'; load() }), E('div', { class: 'mw-h' }, 'Тип'),
    ...[['', 'Все'], ...Object.entries(KINDS).map(([k, v]) => [k, v[0] + ' ' + v[1]])].map(([k, n]) => tabBtn(n, state.kind === k, () => { state.kind = k; load() })));
  pg.append(form()); if (state.err) pg.append(E('div', { class: 'mw-note', style: 'color:var(--bad)' }, state.err));
  pg.append(E('div', { class: 'mw-h' }, state.mine ? 'Мои обращения' : 'Предложения игроков'));
  if (state.loading) pg.append(E('div', { class: 'mw-note' }, 'Загрузка…')); else if (!state.items.length) pg.append(E('div', { class: 'mw-note' }, 'Пока пусто — будьте первым!')); else state.items.forEach(f => pg.append(card(f)));
}
function open() {
  // The game uses window.open for its own panels. Use a normal link instead.
  const link = E('a', { href: 'https://t.me/mw_redmadfox_bot', target: '_blank', rel: 'noopener noreferrer' });
  link.click();
}
function ideas() {
  close(); ov = E('div', { class: 'mw-ov' }, E('div', { class: 'mw-win' }, E('div', { class: 'mw-top' }, E('h2', {}, 'Поддержка и предложения'), E('button', { class: 'mw-x', onclick: close }, '✕')), E('div', { class: 'mw-body' }, E('div', { class: 'mw-tabs' }), E('div', { class: 'mw-pg' }))));
  for (const t of ['keydown', 'keyup']) ov.addEventListener(t, e => e.stopPropagation());
  document.body.append(ov); addEventListener('keydown', onKey, true); load();
}
window.Support = { open, ideas, close };
// кнопка 💡 рядом с панелью аккаунта
addEventListener('DOMContentLoaded', () => { const b = document.getElementById('mwf-bar'); if (b) { const x = E('button', { title: 'Поддержка в Telegram', onclick: open }, '💡'); b.insertBefore(x, b.querySelector('#mwf-lb') || null) } });
})();
