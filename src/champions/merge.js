/**
 * The regulation's data (data.json) with everything the mode with every Pokémon
 * adds (data-all.json). What is in the regulation stays as it is, except that
 * it can also learn テラバースト. The simulator's own monsters (originals.json)
 * come last; they have any ability and move that works for whoever has it, and a few
 * abilities that nobody else has.
 */
function merge(data, extra, originals) {
  const taught = new Set(extra.learnTeraBlast);
  const species = Object.fromEntries(Object.entries(data.species)
    .map(([id, entry]) => [id, taught.has(id) ? { ...entry, moves: [...entry.moves, 'terablast'] } : entry]));
  const join = (key) => ({ ...data[key], ...extra[key] });
  const made = (key) => Object.fromEntries(Object.entries(originals.abilities).map(([id, entry]) => [id, entry[key]]));
  const [moves, abilities] = [join('moves'), { ...join('abilities'), ...made('ja') }];
  const open = {
    abilities: Object.keys(abilities).filter((id) => !originals.withoutAbilities.includes(id)), moves: Object.keys(moves).filter((id) => !originals.withoutMoves.includes(id)),
  };
  const own = Object.fromEntries(Object.entries(originals.species).map(([id, entry]) => [id, { kind: 'original', ...entry, original: true, ...open }]));
  const { perTeam, nameLength, stats } = originals;
  return {
    ...data, originals: { perTeam, nameLength, stats, aka: made('aka') }, species: { ...species, ...extra.species, ...own }, megas: join('megas'), forms: extra.forms, moves,
    abilities, abilityNotes: { ...join('abilityNotes'), ...made('note') }, items: join('items'), tera: { ...extra.tera, ...Object.fromEntries(Object.entries(originals.species).map(([id, { usualTera }]) => [id, usualTera])) }, rank: extra.rank,
  };
}

module.exports = { merge };
