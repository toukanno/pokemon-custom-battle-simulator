const { species, stats: LIMITS, perTeam, nameLength, abilities } = require('./originals.json');
const { all } = require('./catalog');

/**
 * The simulator's own monsters. A player chooses the name, the types and the
 * base stats of each, besides an ability and moves out of nearly all there are.
 * In a team those three are kept as `name`, `types` and `baseStats`.
 */
const isOriginal = (id) => typeof id === 'string' && Object.hasOwn(species, id);

/** Whether an ability is one of those that only they can have. */
const isOwnAbility = (id) => Object.hasOwn(abilities, id ?? '');

const copyOf = (value) => (Array.isArray(value) ? [...value] : value);

/** What the player chose for a member of a team, or what it has from the start. Null for every other Pokémon. It may still have to be checked. */
function ownOf({ species: id, name, types, baseStats }) {
  if (!isOriginal(id)) return null;
  const { ja, types: usual, stats } = species[id];
  return { name: name ?? ja, types: copyOf(types ?? usual), baseStats: copyOf(baseStats ?? stats) };
}

/** A name without anything that can't be seen or takes more than its place. The client does the same (utils/originals.js). */
function cleanName(text) {
  const tidy = (value) => value.normalize('NFKC').replace(/[\s\p{Z}]+/gu, ' ').replace(/[\p{C}\p{M}\p{Default_Ignorable_Code_Point}]/gu, '');
  return [...tidy(tidy(text)).trim()].slice(0, nameLength).join('').trim();
}

const TYPES = [...new Set(Object.values(all.species).flatMap(({ types }) => types))];
const NAMES = new Map(Object.entries(all.species).map(([id, { ja }]) => [cleanName(ja), id]));

/** What is wrong with the name, types or base stats, if anything. */
function problemWith(id, { name, types, baseStats }) {
  if (typeof name !== 'string' || name === '' || cleanName(name) !== name) return `名前は${nameLength}文字までで、見えない文字は使えません。`;
  if ((NAMES.get(name) ?? id) !== id) return 'その名前のポケモンがいます。';
  if (!Array.isArray(types) || types.length < 1 || types.length > 2 || new Set(types).size !== types.length || !types.every((type) => TYPES.includes(type))) return 'タイプは1つか2つにしてください。';
  const { min, max, total } = LIMITS;
  if (!Array.isArray(baseStats) || baseStats.length !== 6 || baseStats.some((value) => !Number.isInteger(value) || value < min || value > max)) return `種族値は1つ${min}〜${max}にしてください。`;
  if (baseStats.reduce((sum, value) => sum + value, 0) > total) return `種族値は合計${total}までです。`;
  return null;
}

/** Whether a team has more of them than it may, or two that can't be told apart. */
function problemInTeam(team) {
  const own = team.filter(({ species: id }) => isOriginal(id));
  if (own.length > perTeam) return `オリジナルは1チーム${perTeam}体までです。`;
  return new Set(own.map(({ name }) => name)).size < own.length ? '同じ名前のオリジナルは入れられません。' : null;
}

module.exports = { isOriginal, isOwnAbility, ownOf, cleanName, problemWith, problemInTeam, PER_TEAM: perTeam };
