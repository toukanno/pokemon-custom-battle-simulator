import { TYPES } from './ja.js';

// The simulator's own monsters. Their player chooses a name, types and base
// stats too, kept in a team as `name`, `types` and `baseStats`. The limits come
// with the data; src/champions/originals.js checks the same on the server.

export const isOriginal = (data, id) => data.species[id]?.original === true;

/** The entry of a team's member in the data, with what was chosen for an original in its place. */
export function infoOf(data, member) {
  const species = data.species[member.species];
  return isOriginal(data, member.species) && member.baseStats ? { ...species, ja: member.name, types: member.types, stats: member.baseStats } : species;
}

/** A name without anything that can't be seen or takes more than its place. */
export function cleanName(data, text) {
  const tidy = (value) => value.normalize('NFKC').replace(/[\s\p{Z}]+/gu, ' ').replace(/[\p{C}\p{M}\p{Default_Ignorable_Code_Point}]/gu, '');
  return [...tidy(tidy(text)).trim()].slice(0, data.originals.nameLength).join('').trim();
}

const taken = new WeakMap();
/** Whose name it is: { [name]: species }. */
function namesIn(data) {
  if (!taken.has(data)) taken.set(data, new Map(Object.entries(data.species).map(([id, { ja }]) => [cleanName(data, ja), id])));
  return taken.get(data);
}

/** Why a name can't be used, if it can't. `others` are the names of the originals beside it. */
export function nameProblem(data, id, name, others) {
  if (name === '') return '名前を入れてください。';
  if ((namesIn(data).get(name) ?? id) !== id) return 'その名前のポケモンがいます。';
  return others.includes(name) ? '同じ名前のオリジナルがチームにいます。' : null;
}

export const sumOf = (baseStats) => baseStats.reduce((sum, value) => sum + value, 0);

/** What an original has from the start. */
export function usualOwn(data, id) {
  const { ja, types, stats } = data.species[id];
  return { name: ja, types: [...types], baseStats: [...stats] };
}

/** The choices of a stored or typed member, with what it has from the start in the place of what can't be. Nothing for every other Pokémon. */
export function cleanOwn(data, { species: id, name, types, baseStats }, others = []) {
  if (!isOriginal(data, id)) return {};
  const usual = usualOwn(data, id);
  const { min, max, total } = data.originals.stats;
  const wanted = typeof name === 'string' ? cleanName(data, name) : '';
  const kinds = Array.isArray(types) ? [...new Set(types)].filter((type) => TYPES.includes(type)).slice(0, 2) : [];
  const fits = Array.isArray(baseStats) && baseStats.length === 6 && baseStats.every((value) => Number.isInteger(value) && value >= min && value <= max) && sumOf(baseStats) <= total;
  // The first name of one that was given another since counts as the one it has now.
  const old = data.species[id].was?.includes(wanted);
  return { name: old || nameProblem(data, id, wanted, others) ? usual.name : wanted, types: kinds.length > 0 ? kinds : usual.types, baseStats: fits ? [...baseStats] : usual.baseStats };
}

/** Whether a team has as many of them as it may. `place` is left out of the count. */
export const isFull = (data, team, place = -1) => Boolean(data.originals) && team.filter(({ species }, index) => index !== place && isOriginal(data, species)).length >= data.originals.perTeam;

/** Whether a search for an ability or a move finds a species. An original can have nearly all of them, so only its usual ones count. */
export const traitsOf = ({ original, abilities, moves, set }) => (original ? [set.ability, ...set.moves] : [...abilities, ...moves]);

/** Base stats in one line, as in a list of them. */
export const statsText = (baseStats) => `${baseStats.join('-')}（合計${sumOf(baseStats)}）`;
