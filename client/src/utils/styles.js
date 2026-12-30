// How a match is fought. The ids and numbers match STYLES in src/champions/team.js.
export const STYLES = [
  { id: 'singles', label: 'シングルバトル', description: '1匹ずつ出す。3匹を選んで戦う', places: 1, picks: 3, min: 3 },
  { id: 'doubles', label: 'ダブルバトル', description: '2匹ずつ並べる。4匹を選んで戦う', places: 2, picks: 4, min: 4 },
];
export const DEFAULT_STYLE = 'singles';
export const styleOf = (id) => STYLES.find((style) => style.id === id) ?? STYLES[0];

/** The same Pokémon with the sets that are usual in doubles, in their order of use there. */
export function withDoubles(data, { rank, sets, megaSets, stones }) {
  const species = Object.fromEntries(Object.entries(data.species).map(([id, entry]) => [id, {
    ...entry, set: sets[id] ?? entry.doubles, ...(megaSets[id] && { megaSets: megaSets[id] }), stone: Object.hasOwn(stones, id) ? stones[id] : entry.stone,
  }]));
  return { ...data, species, rank: rank.filter((id) => species[id]) };
}
