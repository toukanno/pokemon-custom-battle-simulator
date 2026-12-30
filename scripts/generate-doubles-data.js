#!/usr/bin/env node
/**
 * Writes src/champions/data-doubles.json: a usual set for doubles for every
 * Pokémon of both pools, and their order of use.
 *
 *   node scripts/generate-doubles-data.js
 *
 * For the species used most it is what their users have in common
 * (usageDoubles.js). For the others the singles set is turned into one that
 * makes sense beside a partner: it can protect itself, and does nothing that
 * only pays off in a long exchange of one against one.
 */
const fs = require('node:fs');
const path = require('node:path');
const { all } = require('../src/champions/catalog');
const { RANKING, STONES, commonDoublesSet } = require('../src/champions/usageDoubles');

const PROTECTS = ['protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'silktrap', 'burningbulwark'];
// They allow nothing but attacks, or only one move.
const NO_PROTECT = new Set(['choiceband', 'choicespecs', 'choicescarf', 'assaultvest']);
// Too slow, or aimed at a long match of one against one.
const SLOW = ['stealthrock', 'spikes', 'toxicspikes', 'stickyweb', 'yawn', 'toxic', 'substitute', 'curse', 'rest', 'wish', 'irondefense', 'roar', 'whirlwind', 'dragontail', 'leechseed'];
const HELPFUL = ['fakeout', 'followme', 'ragepowder', 'tailwind', 'icywind', 'electroweb', 'snarl', 'helpinghand', 'willowisp', 'thunderwave', 'encore', 'taunt', 'lifedew'];
// The same type without hitting the partner.
const SPARING = { earthquake: ['highhorsepower', 'stompingtantrum', 'drillrun'], surf: ['hydropump', 'scald'], discharge: ['thunderbolt'], sludgewave: ['sludgebomb'], explosion: [], selfdestruct: [] };
// Reaches both opponents at once.
const WIDE = { flamethrower: 'heatwave', stoneedge: 'rockslide' };

function adapt(set, species, holdsNothingElse) {
  const knows = (id) => species.moves.includes(id);
  const moves = set.moves.map((id) => (SPARING[id] ?? []).find((other) => knows(other) && !set.moves.includes(other)) ?? (knows(WIDE[id]) && !set.moves.includes(WIDE[id]) ? WIDE[id] : id));
  const helps = HELPFUL.filter((id) => knows(id) && !moves.includes(id));
  const result = moves.map((id) => (SLOW.includes(id) && helps.length ? helps.shift() : id));
  const protect = PROTECTS.find(knows);
  if (!holdsNothingElse && protect && !result.some((id) => PROTECTS.includes(id)) && result.length === 4) {
    const least = result.findIndex((id) => SLOW.includes(id));
    result[least >= 0 ? least : 3] = protect;
  }
  return { ...set, moves: [...new Set(result)] };
}

const sets = {};
const megaSets = {};
for (const [id, species] of Object.entries(all.species)) {
  const { items } = species.set;
  sets[id] = commonDoublesSet(id) ?? adapt(species.set, species, NO_PROTECT.has(items[0]));
  for (const [stone, set] of Object.entries(species.megaSets ?? {})) (megaSets[id] ??= {})[stone] = adapt(set, species, false);
}
for (const [id, species] of Object.entries(all.species)) {
  for (const stone of Object.keys(species.megaSets ?? {})) {
    const common = commonDoublesSet(stone);
    if (!common) continue;
    delete common.items;
    // Two forms can share a stone but not an ability.
    if (!species.abilities.includes(common.ability)) common.ability = species.megaSets[stone].ability;
    megaSets[id][stone] = common;
  }
}

for (const [id, set] of [...Object.entries(sets), ...Object.entries(megaSets).flatMap(([id, stones]) => Object.values(stones).map((set) => [id, set]))]) {
  const unknown = [...set.moves.filter((move) => !all.species[id].moves.includes(move)), ...(set.items ?? []).filter((item) => !all.items[item])];
  if (unknown.length || !all.species[id].abilities.includes(set.ability)) throw new Error(`${id}: ${unknown} ${set.ability}`);
}
const unknown = RANKING.filter((id) => !all.species[id]);
if (unknown.length) throw new Error(`Unknown in the ranking: ${unknown}`);

// Whoever isn't in the regulation comes after, in its order of use there.
const rank = [...RANKING, ...all.rank.filter((id) => !RANKING.includes(id))];
const file = path.join(__dirname, '..', 'src', 'champions', 'data-doubles.json');
// The stone that a species gets at once; null where most go without.
const stones = Object.fromEntries(Object.entries(STONES).map(([id, { stone, share }]) => [id, share >= 50 ? stone : null]));
fs.writeFileSync(file, `${JSON.stringify({ rank, stones, sets, megaSets })}\n`);
console.log(`${Object.keys(sets).length} sets, ${rank.length} ranked`);
