import { STATS } from './champions.js';

// The orders of the Pokémon list. All but the first have a place for everyone.
export const USAGE = 'usage';
export const ORDERS = [
  { id: USAGE, label: 'よく使われる順' },
  { id: 'number', label: '図鑑順' },
  { id: 'name', label: '名前順' },
  { id: 'total', label: '種族値合計順' },
  ...STATS.map(({ id, label }) => ({ id, label: `${label}順` })),
];

export const total = (species) => species.stats.reduce((sum, value) => sum + value, 0);
const statOf = (id) => STATS.findIndex((stat) => stat.id === id);

/** `entries` of `[id, species]` in an order, the highest first for numbers. Equals go by their total, then by their number. */
export function inOrder(entries, order, places) {
  const stat = statOf(order);
  const first = {
    // Nobody can say how often the originals are used, so they come first.
    [USAGE]: ([a, { kind: first }], [b, { kind: second }]) => Number(second === 'original') - Number(first === 'original') || (places.get(a) ?? places.size) - (places.get(b) ?? places.size),
    number: () => 0,
    name: ([, a], [, b]) => a.ja.localeCompare(b.ja, 'ja'),
    total: ([, a], [, b]) => total(b) - total(a),
  }[order] ?? (([, a], [, b]) => b.stats[stat] - a.stats[stat] || total(b) - total(a));
  return [...entries].sort((a, b) => first(a, b) || a[1].num - b[1].num);
}

/** What a card says of the numbers of a Pokémon: the total, and the one that the list goes by. */
export function numbersOf(species, order) {
  const stat = STATS[statOf(order)] ?? STATS.at(-1);
  return `合計 ${total(species)}・${stat.label} ${species.stats[statOf(stat.id)]}`;
}
