const data = require('../../src/champions/data.json');
const { dex } = require('../../src/champions/dex');
const { describeMove } = require('../../scripts/descriptions');

const notes = [
  ...Object.entries(data.abilities).map(([id, ja]) => [ja, data.abilityNotes[id]]),
  ...Object.values(data.items).filter(({ mega }) => !mega).map(({ ja, note }) => [ja, note]),
  ...Object.values(data.moves).filter(({ note }) => note).map(({ ja, note }) => [ja, note]),
];

test('every ability and item has a readable description', () => {
  for (const [name, note] of notes) {
    if (!/^[^A-Za-z]*(?:(?:HP|PP)[^A-Za-z]*)*。$/.test(note ?? '')) throw new Error(`${name}: ${note}`);
    expect(note).not.toMatch(/undefined|。。/);
  }
});

test('only moves that just deal damage go without a description', () => {
  const plain = Object.keys(data.moves).filter((id) => !data.moves[id].note);
  expect(plain.filter((id) => !dex.moves.get(id).shortDesc.startsWith('No additional effect.'))).toEqual([]);
  expect(plain.filter((id) => data.moves[id].category === 'status')).toEqual([]);
});

test('descriptions follow the numbers of this regulation', () => {
  // These chances and stages differ from ポケットモンスター スカーレット・バイオレット.
  expect(data.moves.ironhead.note).toBe('20%の確率で相手をひるませる。');
  expect(data.moves.crabhammer.note).toBe('急所に当たりやすい。');
  expect(data.moves.flareblitz.note).toBe('与えたダメージの1/3を自分も受ける。10%の確率で相手をやけどさせる。');
  expect(data.moves.watershuriken.note).toBe('先に攻撃できる。続けて2〜5回攻撃する。');
});

test('the generated descriptions are up to date', () => {
  for (const [id, { note = '' }] of Object.entries(data.moves)) expect([id, note]).toEqual([id, describeMove(dex.moves.get(id))]);
});
