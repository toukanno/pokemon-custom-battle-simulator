import { STATS, calculateStats } from './champions.js';
import { infoOf } from './originals.js';
import { TYPES, multiplier } from './typeChart.js';

// Abilities that change what a type of attack does to their owner.
const SHIELDS = {
  levitate: { ground: 0 }, eartheater: { ground: 0 }, flashfire: { fire: 0 }, wellbakedbody: { fire: 0 }, waterabsorb: { water: 0 }, stormdrain: { water: 0 },
  dryskin: { water: 0, fire: 1.25 }, voltabsorb: { electric: 0 }, lightningrod: { electric: 0 }, motordrive: { electric: 0 }, sapsipper: { grass: 0 },
  thickfat: { fire: 0.5, ice: 0.5 }, heatproof: { fire: 0.5 }, waterbubble: { fire: 0.5 }, purifyingsalt: { ghost: 0.5 },
};

function taken(attack, { types }, ability) {
  const value = multiplier(attack, types);
  if (['wonderguard', 'mysticpower'].includes(ability)) return value > 1 ? value : 0;
  return value * (SHIELDS[ability]?.[attack] ?? 1);
}

/** Which types of attack a team suffers from, and which defenders it has nothing strong against. */
export function diagnose(data, team) {
  const members = team.map((member) => ({ ...member, info: infoOf(data, member) }));
  const defence = TYPES.map((type) => {
    const values = members.map(({ info, ability }) => taken(type, info, ability));
    const weak = values.filter((value) => value > 1).length;
    const strong = values.filter((value) => value < 1).length;
    return { type, weak, strong, risky: weak >= 2 && weak - strong >= 2 };
  });
  const attacks = new Set(members.flatMap(({ moves }) => moves.flatMap((id) => (data.moves[id] && data.moves[id].category !== 'status' ? data.moves[id].type : []))));
  const unanswered = TYPES.filter((type) => ![...attacks].some((attack) => multiplier(attack, [type]) > 1));
  const quick = members.flatMap(({ info, moves }) => moves.filter((id) => data.moves[id]?.priority > 0 && data.moves[id].category !== 'status').map((id) => ({ ja: info.ja, move: data.moves[id].ja })));
  return { defence, unanswered, quick };
}

const speedOf = (info, points, nature) => calculateStats(info.stats, points, nature)[STATS.at(-1).id];

/** The team among the Pokémon that are used most, by Speed. The others are as fast as their stat points and nature allow. */
export function speedLine(data, team, { count = 40, scarf = false, tailwind = false } = {}) {
  const usual = (data.rank ?? data.usage).slice(0, count);
  const others = usual.map((id) => ({ id, ja: data.species[id].ja, sprite: data.species[id].sprite, speed: Math.floor(speedOf(data.species[id], { spe: 32 }, 'jolly') * (scarf ? 1.5 : 1)) }));
  const own = team.map((member) => ({ ...member, info: infoOf(data, member) })).map(({ species, points, nature, item, info }) => ({
    id: species, own: true, ja: info.ja, sprite: info.sprite, scarf: item === 'choicescarf',
    speed: Math.floor(speedOf(info, points, nature) * (item === 'choicescarf' ? 1.5 : 1)) * (tailwind ? 2 : 1),
  }));
  return [...own, ...others].sort((a, b) => b.speed - a.speed || Number(Boolean(b.own)) - Number(Boolean(a.own)));
}
