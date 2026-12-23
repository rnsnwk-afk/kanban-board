import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
globalThis.document ??= { addEventListener() {} };
const { clean, move, demo, daysTo } = await import('../store.js');
const ids = (b) => b.cols.map((c) => c.cards.map((k) => k.id));
const board = () => ({ cols: [{ id: 'A', cards: [{ id: 1 }, { id: 2 }, { id: 3 }] }, { id: 'B', cards: [{ id: 4 }] }] });
test('перенос карточек', () => {
  let b = board(); move(b, 1, 'A', 3); assert.deepEqual(ids(b), [[2, 1, 3], [4]]);
  b = board(); move(b, 1, 'A', null); assert.deepEqual(ids(b), [[2, 3, 1], [4]]);
  b = board(); move(b, 2, 'B', 4); assert.deepEqual(ids(b), [[1, 3], [2, 4]]);
  b = board(); assert.equal(move(b, 9, 'A', null), false); assert.equal(move(b, 1, 'Z', null), false); assert.deepEqual(ids(b), [[1, 2, 3], [4]]);
});
test('чужой файл', () => {
  for (const bad of [null, 1, {}, { boards: [] }, { boards: 'x' }]) assert.equal(clean(bad), null);
  const d = clean({ boards: [{ name: 5, color: 'url(x)', cols: [{ limit: -3, cards: [{ title: 'а', labels: [0, 99, 'x', 0], due: 'завтра', list: [{ t: 'б', d: 1 }, {}] }, null] }] }] }), k = d.boards[0].cols[0];
  assert.equal(d.boards[0].color, '#ff7a4d'); assert.equal(k.limit, 0); assert.deepEqual([k.cards[0].labels, k.cards[0].due, k.cards[0].list], [[0], '', [{ t: 'б', d: true }]]); assert.equal(k.cards[1].title, 'Без названия');
});
test('свой файл возвращается без потерь', () => { const strip = (d) => JSON.parse(JSON.stringify(d.boards, (k, v) => (k === 'id' ? undefined : v))), d = demo(); assert.deepEqual(strip(clean(JSON.parse(JSON.stringify(d)))), strip(d)); });
test('дни до срока', () => { const now = new Date(2027, 2, 28, 23, 50); assert.equal(daysTo('2027-03-28', now), 0); assert.equal(daysTo('2027-03-29', now), 1); assert.equal(daysTo('2027-02-28', now), -28); });
