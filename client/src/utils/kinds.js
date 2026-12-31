// The special kinds of Pokémon. The ids and names match KINDS in src/champions/catalog.js.
export const KINDS = [
  { id: 'mythical', label: '幻' },
  { id: 'legendary', label: '伝説' },
  { id: 'sublegendary', label: '準伝説' },
  { id: 'ultrabeast', label: 'ウルトラビースト' },
  { id: 'paradox', label: 'パラドックス' },
  { id: 'original', label: 'オリジナル' },
  { id: 'originallegend', label: 'オリジナル伝説級' },
];
export const GENERATIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Only the kinds there are, for what was stored or typed. */
export const knownKinds = (value) => (Array.isArray(value) ? KINDS.map(({ id }) => id).filter((id) => value.includes(id)) : []);
export const kindJa = (kind) => KINDS.find(({ id }) => id === kind)?.label;
export const kindsJa = (kinds) => knownKinds(kinds).map(kindJa).join('・');

/** Whether a match without these kinds still has originals, which バケモノ解禁戦 needs. */
export const hasOriginals = (without) => !['original', 'originallegend'].every((kind) => without.includes(kind));

/** The members that can't take part in a match without these kinds. */
export const barredFrom = (data, team, without) => team.filter(({ species }) => without.includes(data.species[species].kind));

/** In the list each kind is shown with the rest ('with'), left out ('without'), or shown alone ('only'). */
export const NEXT_VIEW = { with: 'without', without: 'only', only: 'with' };
export const VIEW_JA = { with: 'あり', without: 'なし', only: 'だけ' };
export function isInView(kind, views) {
  const only = Object.values(views).includes('only');
  return only ? views[kind] === 'only' : views[kind] !== 'without';
}
