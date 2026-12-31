const { dex } = require('./dex');
const { all } = require('./catalog');
const { species: ORIGINALS, stats: LIMITS } = require('./originals.json');
const { problemWith, PER_TEAM } = require('./originals');
const { STATS, TERA_TYPES, createRandomTeam, shuffle } = require('./team');

/**
 * バケモノ解禁戦: the CPU's team holds two originals that are as strong as
 * those a player can make. Their names, types, base stats, abilities and moves
 * are made up anew for every match.
 */
const TOTAL = { min: 1000, max: LIMITS.max * STATS.length };
const LEAST = 60;

// One of its own abilities is always there. The other monster can have any of these.
const OWN = ['mysticpower', 'fiercemight'];
const OTHERS = ['wonderguard', 'hugepower', 'multiscale', 'speedboost', 'adaptability', 'protean', 'tintedlens', 'beastboost', 'magicguard', 'regenerator'];
// Most moves can't hurt these. Two that can't hurt each other would go on until
// nothing is left to attack with, so they poison instead of healing.
const GUARDED = new Set(['mysticpower', 'wonderguard']);

// A physical and a special attack of each type. None of them hits an ally, needs a turn to get ready or gets past an ability.
const ATTACKS = {
  normal: ['bodyslam', 'hypervoice'], fire: ['sacredfire', 'flamethrower'], water: ['liquidation', 'scald'], electric: ['plasmafists', 'thunderbolt'],
  grass: ['leafblade', 'energyball'], ice: ['iciclecrash', 'icebeam'], fighting: ['closecombat', 'aurasphere'], poison: ['poisonjab', 'sludgebomb'],
  ground: ['highhorsepower', 'earthpower'], flying: ['drillpeck', 'airslash'], psychic: ['psychicfangs', 'psychic'], bug: ['leechlife', 'bugbuzz'],
  rock: ['stoneedge', 'powergem'], ghost: ['spectralthief', 'shadowball'], dragon: ['dragonclaw', 'dragonpulse'], dark: ['crunch', 'darkpulse'],
  steel: ['ironhead', 'flashcannon'], fairy: ['playrough', 'moonblast'],
};
const TYPES = Object.keys(ATTACKS);
const ITEMS = ['focussash', 'lifeorb', 'expertbelt', 'leftovers', 'sitrusberry', 'lumberry', 'shellbell', 'scopelens'];

// A name is a word for its first type and one for what it is.
const WORDS = {
  normal: ['ムゲン', 'マッサラ', 'ハクジツ'], fire: ['ホムラ', 'グレン', 'シャクネツ'], water: ['ウズシオ', 'ワダツミ', 'フカミ'], electric: ['イカズチ', 'ライメイ', 'シデン'],
  grass: ['モリヌシ', 'イバラ', 'ジュカイ'], ice: ['ヒョウガ', 'フブキ', 'トウド'], fighting: ['ゴウケン', 'シュラ', 'ケンゴウ'], poison: ['ドクヌマ', 'ショウキ', 'ムラサキ'],
  ground: ['ダイチ', 'ジワレ', 'サキュウ'], flying: ['アマカケ', 'ソラヌシ', 'ツムジ'], psychic: ['ユメミ', 'ゲンム', 'センリ'], bug: ['ヨロイ', 'ムシクイ', 'マユ'],
  rock: ['ガンペキ', 'イワト', 'コウセキ'], ghost: ['ヨミ', 'タソガレ', 'ユウゲン'], dragon: ['リュウセイ', 'テンリュウ', 'ウロコ'], dark: ['クラヤミ', 'マガツ', 'シッコク'],
  steel: ['クロガネ', 'テッサ', 'ハガネ'], fairy: ['ツキカゲ', 'マヨイ', 'オボロ'],
};
const TAILS = ['オロチ', 'キバ', 'オウ', 'ヅノ', 'マル', 'ギバ', 'ヌエ', 'ツチ', 'ムシャ', 'ドウジ', 'グルマ', 'ハバキ'];

const pick = (list, random) => list[Math.floor(random() * list.length)];

function makeName(id, type, taken, random) {
  const names = shuffle(WORDS[type].flatMap((word) => TAILS.map((tail) => word + tail)), random);
  // Neither the name of a real Pokémon nor the one beside it.
  return names.find((name) => name !== taken && !problemWith(id, { name, types: [type], baseStats: ORIGINALS[id].stats }));
}

/** Six base stats with a total from 1000 to the most there can be, more of it where the monster needs it. */
function makeStats(physical, random, [min, max]) {
  const total = min + Math.floor(random() * (max - min + 1));
  const [strong, weak] = physical ? ['atk', 'spa'] : ['spa', 'atk'];
  const weights = STATS.map((stat) => ({ [strong]: 1.8, [weak]: 0.5, spe: 1.3 }[stat] ?? 1) * (0.6 + random() * 0.8));
  const values = STATS.map(() => LEAST);
  for (let left = total - LEAST * STATS.length; left > 0;) {
    const open = STATS.map((_, index) => index).filter((index) => values[index] < LIMITS.max);
    const sum = open.reduce((so, index) => so + weights[index], 0);
    const before = left;
    for (const index of open) {
      const more = Math.min(LIMITS.max - values[index], Math.floor((before * weights[index]) / sum), left);
      values[index] += more;
      left -= more;
    }
    // Too little is left to be shared out.
    if (left === before) {
      values[open[0]] += 1;
      left -= 1;
    }
  }
  return values;
}

function makeMoves(types, physical, ability, random) {
  const others = shuffle(TYPES.filter((type) => !types.includes(type)), random);
  const attacks = [...types, ...others].map((type) => ATTACKS[type][physical ? 0 : 1]);
  const boost = physical ? 'swordsdance' : 'nastyplot';
  const extra = GUARDED.has(ability) ? ['toxic'] : ability === 'fiercemight' ? ['recover', attacks[3], attacks[3]] : ['recover', boost, attacks[3]];
  return [...attacks.slice(0, 3), pick(extra, random)];
}

/** One monster. `ability` and `items` are for it alone; `beside` is the name of the other one. */
function makeMonster(id, ability, items, beside, random, total) {
  // Nearly always two types, each with moves of its own.
  const types = shuffle(TYPES, random).slice(0, random() < 0.85 ? 2 : 1);
  // Only the attack that ちからもち makes stronger is worth anything with it.
  const physical = ability === 'hugepower' || random() < 0.5;
  return {
    species: id, name: makeName(id, types[0], beside, random), types, baseStats: makeStats(physical, random, total), ability,
    item: items.find((item) => !(item === 'expertbelt' && ability === 'tintedlens')) ?? null,
    nature: physical ? pick(['adamant', 'jolly'], random) : pick(['modest', 'timid'], random),
    points: { hp: 2, [physical ? 'atk' : 'spa']: 32, spe: 32 },
    moves: makeMoves(types, physical, ability, random), tera: pick(TERA_TYPES.filter((type) => type !== 'stellar'), random),
  };
}

/** The kinds of originals that a match without some kinds still has. */
const usableIds = (without) => Object.keys(ORIGINALS).filter((id) => !without.includes(all.species[id].kind));
const hasMonsters = (without) => usableIds(without).length >= PER_TEAM;

/** So many monsters to stand beside `others`, whose items they leave alone. One at least has an ability of its own, unless they are `tame`. */
function createMonsters(count, others, random, { without = [], total = [TOTAL.min, TOTAL.max], tame = false } = {}) {
  const items = shuffle(ITEMS.filter((id) => !others.some(({ item }) => item === id)), random);
  const first = pick(tame ? OTHERS.filter((id) => !GUARDED.has(id)) : OWN, random);
  const second = pick([...(tame ? [] : OWN), ...OTHERS].filter((id) => id !== first && !(GUARDED.has(first) && GUARDED.has(id))), random);
  const abilities = count === 1 ? [first] : shuffle([first, second], random);
  const monsters = [];
  for (const [index, id] of shuffle(usableIds(without), random).slice(0, count).entries()) {
    monsters.push(makeMonster(id, abilities[index], items.splice(0, 1), monsters[0]?.name, random, total));
  }
  return monsters;
}

/** A random team as the CPU has it, with two monsters in it. */
function createMonsterTeam(random = Math.random, likeness = 1, style = undefined, without = []) {
  const others = createRandomTeam(random, likeness, 'all', style, [...new Set([...without, 'original', 'originallegend'])]);
  // Whoever can Mega Evolve stays.
  const leaving = new Set(others.filter(({ item }) => !all.items[item]?.mega).slice(0, others.length + PER_TEAM - 6));
  const rest = others.filter((member) => !leaving.has(member));
  return shuffle([...rest, ...createMonsters(PER_TEAM, rest, random, { without })], random);
}

module.exports = { ATTACKS, WORDS, TAILS, TOTAL, createMonsters, createMonsterTeam, hasMonsters };
