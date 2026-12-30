import { cleanTeam, createMember } from './champions.js';
import { isFull, isOriginal } from './originals.js';
import { opponentTeam } from './series.js';

// One match after another with a borrowed team, until the first defeat. After
// each win one of the Pokémon that were beaten can join in place of another.

/** The CPU gets better as the wins add up. */
export const levelAfter = (wins) => (wins < 2 ? 'easy' : wins < 5 ? 'normal' : 'hard');

/** The set of every opponent that came out in a finished match, in its team's order. */
export function beatenIn(data, match) {
  return opponentTeam(match).filter((_, index) => match.view.opponent.team[index]?.seen).filter(({ species }) => data.species[species]);
}

/** The team with a new member in the place of an old one. An item that is already in use is swapped for a usual one. */
export function recruit(data, team, member, place) {
  const others = team.filter((_, index) => index !== place);
  const item = others.some((entry) => entry.item && entry.item === member.item) ? createMember(data, member.species, others).item : member.item;
  return cleanTeam(data, team.map((entry, index) => (index === place ? { ...member, item } : entry)));
}

/** Two of the same kind can't be in one team, whatever their form, and only so many originals. */
export const canJoin = (data, team, member, place) => !(isOriginal(data, member.species) && isFull(data, team, place)) && !team.some(({ species }, index) => index !== place && data.species[species].num === data.species[member.species].num);
