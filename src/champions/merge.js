/**
 * The regulation's data (data.json) with everything the mode with every Pokémon
 * adds (data-all.json). What is in the regulation stays as it is, except that
 * it can also learn テラバースト. The simulator's own monsters (originals.json)
 * come last; they have any ability and move that works for whoever has it.
 */
function merge(data, extra, originals) {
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

module.exports = { merge };
