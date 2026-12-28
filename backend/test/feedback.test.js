import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanFeedback, isAdmin, KINDS } from '../src/feedback.js';

test('валидация обращения: границы, очистка, вид по умолчанию', () => {
  assert.match(cleanFeedback(null).error, /Пустой/);
  assert.match(cleanFeedback({ title: 'ab', body: 'достаточно длинный текст' }).error, /Заголовок/);
  assert.match(cleanFeedback({ title: 'Нормальный заголовок', body: 'коротко' }).error, /подробнее/);
  const r = cleanFeedback({ kind: 'hack', title: '  Добавить снайперов \u0000 ', body: 'x'.repeat(5000), contact: 'a@b.c' }).value;
  assert.equal(r.kind, 'idea'); assert.equal(r.title, 'Добавить снайперов'); assert.equal(r.body.length, 2000);
  for (const k of KINDS) assert.equal(cleanFeedback({ kind: k, title: 'Заголовок', body: 'Достаточно длинный текст' }).value.kind, k);
});
test('администраторы задаются переменной ADMIN_USERS без учёта регистра', () => {
  assert.ok(isAdmin('Boss', 'boss, other')); assert.ok(isAdmin('other', 'boss,Other'));
  assert.ok(!isAdmin('x', 'boss')); assert.ok(!isAdmin('x', '')); assert.ok(!isAdmin('', 'x'));
});
