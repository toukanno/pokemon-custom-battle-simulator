/**
 * The regulation's data (data.json) with everything the mode with every Pokémon
 * adds (data-all.json). What is in the regulation stays as it is, except that
 * it can also learn テラバースト.
 */
function merge(data, extra) {
  const taught = new Set(extra.learnTeraBlast);
  const species = Object.fromEntries(Object.entries(data.species)
    .map(([id, entry]) => [id, taught.has(id) ? { ...entry, moves: [...entry.moves, 'terablast'] } : entry]));
  const join = (key) => ({ ...data[key], ...extra[key] });
  return {
    ...data, species: { ...species, ...extra.species }, megas: join('megas'), forms: extra.forms, moves: join('moves'),
    abilities: join('abilities'), abilityNotes: join('abilityNotes'), items: join('items'), tera: extra.tera, rank: extra.rank,
  };
}

module.exports = { merge };
