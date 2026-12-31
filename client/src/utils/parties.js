import { STATS, cleanTeam } from './champions.js';
import { infoOf } from './originals.js';
import { BIG_POOL } from './pools.js';

// Teams that were saved under a name: { id, name, pool, team, look, at }. The
// six slots are where teams are put together; these are kept until they are
// deleted. `look` holds the name and picture of each member, so that the list
// can be shown without the data of the pool a party belongs to.

export const PARTIES_MAX = 100;
export const NAME_LENGTH = 20;

/** A name without anything that can't be seen or takes more than its place. */
export const cleanPartyName = (text) => [...text.replace(/[\s\p{Cc}]+/gu, ' ').trim()].slice(0, NAME_LENGTH).join('').trim();

/** The name, with a number behind it if another party has it. */
export function freeName(wanted, parties) {
  const taken = new Set(parties.map(({ name }) => name));
  for (let number = 1; ; number += 1) {
    const end = number === 1 ? '' : ` ${number}`;
    const name = `${[...wanted].slice(0, NAME_LENGTH - end.length).join('').trim()}${end}`;
    if (!taken.has(name)) return name;
  }
}
/** What a team is called until somebody has a better idea. */
export const suggestName = (data, team, parties) => freeName(`${infoOf(data, team[0]).ja}のパーティ`, parties);

const lookOf = (data, team) => team.map((member) => ({ ja: infoOf(data, member).ja, sprite: data.species[member.species].sprite }));

/** What is saved of a team, everything but its name and id. */
export const contentOf = (data, pool, team) => ({ pool, team, look: lookOf(data, team), at: Date.now() });
export const newParty = (name, content) => ({ id: `${Date.now()}-${Math.random()}`, name, ...content });

const KEYS = ['species', 'item', 'ability', 'nature', 'tera', 'name'];
const listOf = ({ moves, types = [], baseStats = [], points }) => [moves, types, baseStats, STATS.map(({ id }) => points?.[id] ?? 0)].join('|');
/** Whether two checked teams are the same in everything, their order included. */
export const sameTeam = (one, other) => one.length === other.length &&
  one.every((member, index) => KEYS.every((key) => (member[key] ?? null) === (other[index][key] ?? null)) && listOf(member) === listOf(other[index]));

/** The bigger pool can take every party, the regulation only its own. */
const fitsIn = (pool, party) => party.pool === pool || pool === BIG_POOL;
const holds = (data, pool, party, team) => fitsIn(pool, party) && sameTeam(cleanTeam(data, party.team), team);

/** The saved party a slot's team belongs to, if any, and whether it is still just like it: { party, kept }. */
export function partyOf(data, pool, parties, team, link) {
  if (team.length === 0) return { party: null, kept: false };
  const linked = parties.find(({ id }) => id === link);
  if (linked && holds(data, pool, linked, team)) return { party: linked, kept: true };
  const same = linked ? null : parties.find((party) => holds(data, pool, party, team));
  return { party: linked ?? same ?? null, kept: Boolean(same) };
}

/** Where a party opens: in the open slot if nothing is lost by it, else in one that is free, else there all the same. */
export function placeFor(data, pool, parties, teams, open) {
  const loses = (index) => teams[index].length > 0 && !parties.some((party) => holds(data, pool, party, teams[index]));
  if (!loses(open)) return { place: open, loses: false };
  const free = teams.findIndex((team) => team.length === 0);
  const place = free >= 0 ? free : teams.findIndex((_, index) => !loses(index));
  return place >= 0 ? { place, loses: false } : { place: open, loses: true };
}

/** What a party had when it was saved and can't have now, in a few words; null if it is all there. */
export function lostFrom(party, team) {
  const gone = party.team.flatMap(({ species }, index) => (team.some((member) => member.species === species) ? [] : [party.look[index]?.ja ?? species]));
  if (gone.length > 0) return `${gone.join('・')}は、今のルールで使えないので外しました。`;
  const wanted = party.team.map((member, index) => ({ ...member, tera: member.tera ?? team[index].tera }));
  return sameTeam(wanted, team) ? null : '今のルールに合わせて、技や持ち物の一部を変えました。';
}
