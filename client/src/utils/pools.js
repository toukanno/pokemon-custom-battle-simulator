// Which Pokémon can be used. The ids match POOLS in src/champions/catalog.js.
export const POOLS = [
  { id: 'champions', label: 'チャンピオンズのみ', description: 'レギュレーションM-Dで使えるポケモン' },
  { id: 'all', label: '全ポケモン', description: 'ポリゴン2やヌケニンも。テラスタルあり' },
];
export const DEFAULT_POOL = 'champions';

/**
 * The regulation's data with what the other pool adds, as src/champions/merge.js
 * does it on the server.
 */
export function mergeData(data, extra) {
  const taught = new Set(extra.learnTeraBlast);
  const species = Object.fromEntries(Object.entries(data.species)
    .map(([id, entry]) => [id, taught.has(id) ? { ...entry, moves: [...entry.moves, 'terablast'] } : entry]));
  const join = (key) => ({ ...data[key], ...extra[key] });
  return {
    ...data, species: { ...species, ...extra.species }, megas: join('megas'), forms: extra.forms, moves: join('moves'),
    abilities: join('abilities'), abilityNotes: join('abilityNotes'), items: join('items'), tera: extra.tera, rank: extra.rank,
  };
}
