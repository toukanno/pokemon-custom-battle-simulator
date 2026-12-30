// Which Pokémon can be used. The ids match POOLS in src/champions/catalog.js.
export const POOLS = [
  { id: 'champions', label: 'チャンピオンズのみ', description: 'レギュレーションM-Dで使えるポケモン' },
  { id: 'all', label: '全ポケモン', description: 'ポリゴン2やオリジナルも。テラスタルあり' },
];
export const DEFAULT_POOL = 'champions';

/**
 * The regulation's data with what the other pool adds, as src/champions/merge.js
 * does it on the server.
 */
export function mergeData(data, extra, originals) {
  const taught = new Set(extra.learnTeraBlast);
  const species = Object.fromEntries(Object.entries(data.species)
    .map(([id, entry]) => [id, taught.has(id) ? { ...entry, moves: [...entry.moves, 'terablast'] } : entry]));
  const join = (key) => ({ ...data[key], ...extra[key] });
  const [moves, abilities] = [join('moves'), join('abilities')];
  const open = {
    abilities: Object.keys(abilities).filter((id) => !originals.withoutAbilities.includes(id)), moves: Object.keys(moves).filter((id) => !originals.withoutMoves.includes(id)),
  };
  const own = Object.fromEntries(Object.entries(originals.species).map(([id, entry]) => [id, { ...entry, kind: 'original', ...open }]));
  const { perTeam, nameLength, stats } = originals;
  return {
    ...data, originals: { perTeam, nameLength, stats }, species: { ...species, ...extra.species, ...own }, megas: join('megas'), forms: extra.forms, moves,
    abilities, abilityNotes: join('abilityNotes'), items: join('items'), tera: { ...extra.tera, ...Object.fromEntries(Object.entries(originals.species).map(([id, { usualTera }]) => [id, usualTera])) }, rank: extra.rank,
  };
}
