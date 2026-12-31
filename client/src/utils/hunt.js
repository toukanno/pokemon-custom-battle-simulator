// 捕食モード: one weak original takes something from an opponent after every
// win, until ten are won or one is lost. src/champions/hunt.js makes up who is met.

export const GOAL = 10;
/** The share of its highest base stat that an opponent loses to the one that eats it. */
export const SHARE = 0.8;
const MOVES = 4;
/** Every meal makes all of its base stats a little higher as well. */
export const GROWTH = 10;

/** The hunter comes first in its team. */
export const hunterOf = (team) => team[0];

const highest = (stats) => stats.indexOf(Math.max(...stats));

/** The hunter after a win, before it takes anything. */
export function grown(data, hunter) {
  const { max } = data.originals.stats;
  return { ...hunter, baseStats: hunter.baseStats.map((value) => Math.min(max, value + GROWTH)) };
}

/** What the hunter would be after taking a base stat. */
function withStat(data, hunter, stats) {
  const { max } = data.originals.stats;
  const place = highest(stats);
  // Six at the most stay below the limit of the total.
  const gain = Math.min(max - hunter.baseStats[place], Math.round(stats[place] * SHARE));
  return { place, gain, baseStats: hunter.baseStats.map((value, index) => (index === place ? value + gain : value)) };
}

/**
 * Everything that can be taken from one opponent. `drop` lists what has to
 * make room for it, if anything does; `take(dropped)` gives the hunter after it.
 */
export function spoils(data, hunter, prey) {
  const { moves, abilities } = data.species[hunter.species];
  const { stats, types } = prey.baseStats ? { stats: prey.baseStats, types: prey.types } : data.species[prey.species];
  const swap = (list, dropped, next) => (dropped === undefined ? [...list, next] : list.map((entry) => (entry === dropped ? next : entry)));
  const stat = withStat(data, hunter, stats);
  return [
    ...(stat.gain > 0 ? [{ kind: 'stat', id: stat.place, gain: stat.gain, drop: [], take: () => ({ ...hunter, baseStats: stat.baseStats }) }] : []),
    ...prey.moves.filter((id) => moves.includes(id) && !hunter.moves.includes(id))
      .map((id) => ({ kind: 'move', id, drop: hunter.moves.length < MOVES ? [] : hunter.moves, take: (dropped) => ({ ...hunter, moves: swap(hunter.moves, dropped, id) }) })),
    ...(abilities.includes(prey.ability) && prey.ability !== hunter.ability ? [{ kind: 'ability', id: prey.ability, drop: [], take: () => ({ ...hunter, ability: prey.ability }) }] : []),
    ...types.filter((id) => !hunter.types.includes(id))
      .map((id) => ({ kind: 'type', id, drop: hunter.types.length < 2 ? [] : hunter.types, take: (dropped) => ({ ...hunter, types: swap(hunter.types, dropped, id) }) })),
  ];
}
