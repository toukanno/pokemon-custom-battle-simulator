const { dex, createValidator } = require('./dex');
const { all, POOLS, DEFAULT_POOL, KINDS } = require('./catalog');
const { RANKING } = require('./usage');
const { isOriginal, ownOf, problemWith, problemInTeam, PER_TEAM } = require('./originals');
const originals = require('./originals.json');
const { STONES } = require('./usageDoubles');
const doubles = require('./data-doubles.json');

// How a match is fought: Pokémon on each side of the field, taken along, and the fewest a team needs.
const STYLES = { singles: { places: 1, picks: 3, min: 3 }, doubles: { places: 2, picks: 4, min: 4 } };
const DEFAULT_STYLE = 'singles';
const isStyle = (value) => typeof value === 'string' && Object.hasOwn(STYLES, value);
const TEAM_SIZE = { min: STYLES.singles.min, max: 6 };
const PICK_SIZE = STYLES.singles.picks;
const MAX_POINTS = 66;
const MAX_POINTS_PER_STAT = 32;
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const TERA_TYPES = [
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon',
  'dark', 'steel', 'fairy', 'stellar',
];

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const has = (table, id) => typeof id === 'string' && Object.hasOwn(table, id);

/** Returns a clean copy of one team member, or a message saying what's wrong. */
function checkMember(input, pool, without) {
  const data = POOLS[pool];
  if (!isRecord(input) || !has(data.species, input.species)) return { error: '使えないポケモンが含まれています。' };
  const species = data.species[input.species];
  const fail = (message) => ({ error: `${species.ja}：${message}` });
  if (without.includes(species.kind)) return fail(`この対戦は${KINDS[species.kind]}なしです。`);

  const own = ownOf(input);
  const problem = own && problemWith(input.species, own);
  if (problem) return fail(problem);
  if (!species.abilities.includes(input.ability)) return fail('この特性は持てません。');
  if (input.item !== null && input.item !== undefined && !has(data.items, input.item)) return fail('この持ち物は使えません。');
  if (typeof input.nature !== 'string' || !dex.natures.get(input.nature).exists) return fail('性格が正しくありません。');
  // Some forms exist only with their item, which nothing else can use.
  const { users } = data.items[input.item] ?? {};
  if ((species.items && !species.items.includes(input.item)) || (users && !users.includes(input.species))) return fail('この持ち物では使えません。');
  const { moves } = input;
  if (!Array.isArray(moves) || moves.length < 1 || moves.length > 4 || new Set(moves).size !== moves.length) {
    return fail('技は1〜4個で、重複なしにしてください。');
  }
  if (moves.some((id) => !species.moves.includes(id))) return fail('覚えられない技が含まれています。');

  const points = isRecord(input.points) ? input.points : {};
  const values = STATS.map((stat) => points[stat] ?? 0);
  if (values.some((value) => !Number.isInteger(value) || value < 0 || value > MAX_POINTS_PER_STAT)) {
    return fail(`能力ポイントは1つ${MAX_POINTS_PER_STAT}までです。`);
  }
  if (values.reduce((sum, value) => sum + value, 0) > MAX_POINTS) return fail(`能力ポイントは合計${MAX_POINTS}までです。`);

  let tera = null;
  if (pool === 'all') {
    tera = input.tera ?? data.tera[input.species];
    if (!TERA_TYPES.includes(tera) || (species.tera && species.tera !== tera)) return fail('このテラスタイプにはできません。');
  }

  return {
    member: {
      species: input.species, ability: input.ability, item: input.item ?? null, nature: input.nature.toLowerCase(),
      points: Object.fromEntries(STATS.map((stat, index) => [stat, values[index]])), moves: [...moves], ...(tera && { tera }), ...own,
    },
  };
}

/** Checks a whole team against the regulation, or against what the pool with every Pokémon allows, less the kinds that a match does `without`. */
function checkTeam(input, pool = DEFAULT_POOL, style = DEFAULT_STYLE, without = []) {
  const { min } = STYLES[style];
  if (!Array.isArray(input) || input.length < min || input.length > TEAM_SIZE.max) {
    return { errors: [`${style === 'doubles' ? 'ダブルバトルでは、' : ''}ポケモンは${min}〜${TEAM_SIZE.max}匹選んでください。`] };
  }
  const checked = input.map((member) => checkMember(member, pool, without));
  const errors = checked.flatMap(({ error }) => error ?? []);
  if (errors.length) return { errors };

  const team = checked.map(({ member }) => member);
  // Forms share a Pokédex number, so two Rotom forms count as the same Pokémon.
  const numbers = team.map(({ species }) => all.species[species].num);
  if (new Set(numbers).size !== numbers.length) errors.push('同じポケモンは1匹までです。');
  const items = team.flatMap(({ item }) => item ?? []);
  if (new Set(items).size !== items.length) errors.push('同じ持ち物は1つまでです。');
  const problem = problemInTeam(team);
  if (problem) errors.push(problem);
  if (errors.length) return { errors };

  if (pool === 'all') return { team };

  // The simulator knows rules this file doesn't, such as moves that can't be
  // combined, so it has the last word.
  const problems = createValidator().validateTeam(toSimulatorTeam(team));
  if (problems) return { errors: ['レギュレーションで使えない組み合わせがあります。'], problems };
  return { team };
}

/** The chosen types and base stats of an original in the simulator's wording, which dex.js reads. */
function toSimulatorOwn(member) {
  const { types, baseStats } = ownOf(member);
  return { types: types.map((type) => dex.types.get(type).name), baseStats: Object.fromEntries(STATS.map((stat, index) => [stat, baseStats[index]])) };
}

/** Members are named by their index, which is how battleLog.js tells them apart. */
function toSimulatorTeam(team) {
  return team.map((member, index) => ({
    name: String(index),
    species: all.species[member.species].name,
    ability: dex.abilities.get(member.ability).name,
    item: member.item ? dex.items.get(member.item).name : '',
    moves: member.moves.map((id) => dex.moves.get(id).name),
    nature: dex.natures.get(member.nature).name,
    evs: { ...member.points },
    ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    level: 50,
    ...(member.tera && { teraType: dex.types.get(member.tera).name }),
    gender: '',
    ...(isOriginal(member.species) && { own: toSimulatorOwn(member) }),
  }));
}

function shuffle(list, random) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const megaStones = new Map();
for (const [id, item] of Object.entries(all.items)) {
  for (const species of Object.keys(item.mega ?? {})) megaStones.set(species, [...(megaStones.get(species) ?? []), id]);
}
const usageOf = new Map(RANKING.map((entry) => [entry.species, entry]));
const placesOf = (ids) => new Map(ids.map((id, index) => [id, index + 1]));
const PLACES = {
  singles: { champions: placesOf(RANKING.map(({ species }) => species)), all: placesOf(all.rank) },
  doubles: { champions: placesOf(doubles.rank.filter((id) => POOLS.champions.species[id])), all: placesOf(doubles.rank) },
};
// Nobody's teams can say how often the originals are used, so they are drawn like something fairly common.
// The legendary ones come up much less.
const ORIGINAL_PLACES = { original: 20, originallegend: 60 };
// Without these the set makes no sense, so there is no replacement for them.
const ESSENTIAL_ITEMS = new Set(['toxicorb', 'flameorb', 'lightclay']);

/** The stone a species usually holds, and how many of its users, in percent, have one. */
function usualStone(speciesId, style) {
  const stones = megaStones.get(speciesId) ?? [];
  if (style === 'doubles' && STONES[speciesId]) return { stones, ...STONES[speciesId] };
  const usual = usageOf.get(speciesId);
  if (!stones.length) return { stones, share: 0 };
  if (usual?.item === 'mega') return { stones, stone: stones[0], share: usual.share };
  return stones.includes(usual?.item) ? { stones, stone: usual.item, share: usual.share } : { stones, stone: stones[0], share: 10 };
}

/**
 * A random legal team built from each species' default sets. Species that are
 * used more come up more often: `likeness` 0 draws all alike, and the higher
 * it is, the more a team resembles those of ranked matches.
 */
function createRandomTeam(random = Math.random, likeness = 1, pool = DEFAULT_POOL, style = DEFAULT_STYLE, without = []) {
  const data = POOLS[pool];
  const places = PLACES[style][pool];
  const setsOf = (id) => (isOriginal(id) ? { set: originals.species[id][style === 'doubles' ? 'doubles' : 'set'] } : style === 'doubles' ? { set: doubles.sets[id], megaSets: doubles.megaSets[id] } : data.species[id]);
  const team = [];
  const numbers = new Set();
  const items = new Set();
  // Drawing without replacement, weighted by rank.
  const order = Object.entries(data.species)
    // Of every Pokémon there is, most have never been a choice in battle.
    .filter(([id, { kind }]) => (pool === DEFAULT_POOL || places.has(id) || isOriginal(id)) && !without.includes(kind))
    .map((entry) => ({ entry, key: -Math.log(1 - random()) * ((ORIGINAL_PLACES[entry[1].kind] ?? places.get(entry[0]) ?? places.size) + 8) ** likeness }))
    .sort((a, b) => a.key - b.key).map(({ entry }) => entry);

  for (const [speciesId, species] of order) {
    if (team.length === TEAM_SIZE.max) break;
    const { set: { items: preferred, ...set }, megaSets } = setsOf(speciesId);
    const { stones, stone, share } = usualStone(speciesId, style);
    const needsMega = !team.some(({ item }) => data.items[item]?.mega);
    if (numbers.has(species.num) || set.moves.length < 4) continue;
    if (isOriginal(speciesId) && team.filter((member) => isOriginal(member.species)).length === PER_TEAM) continue;
    if (team.filter((member) => data.species[member.species].kind === species.kind).length === originals.kindPerRandomTeam[species.kind]) continue;
    // The last place is kept for a Pokémon that can Mega Evolve.
    const last = team.length === TEAM_SIZE.max - 1;
    if (last && needsMega && !stones.length) continue;
    // Nearly always seen with its stone, and the team already has one.
    if (!needsMega && share >= 80) continue;
    const roll = random() * 100;
    const mega = !needsMega || !stones.length ? null : roll < share || (last && stones.length === 1) ? stone
      : stones.length > 1 && (last || share >= 60) ? stones.find((id) => id !== stone) : null;
    const item = mega ?? [...preferred, ...(ESSENTIAL_ITEMS.has(preferred[0]) || species.items ? [] : ['leftovers', 'sitrusberry', 'focussash', 'lumberry', 'scopelens', 'shellbell'])]
      .find((id) => !items.has(id));
    if (!item) continue;
    numbers.add(species.num);
    items.add(item);
    team.push({ species: speciesId, item, ...structuredClone(megaSets?.[item] ?? set), ...(pool === 'all' && { tera: data.tera[speciesId] }), ...ownOf({ species: speciesId }) });
  }
  return shuffle(team, random);
}

module.exports = {
  STYLES, DEFAULT_STYLE, isStyle, TEAM_SIZE, PICK_SIZE, TERA_TYPES, MAX_POINTS, MAX_POINTS_PER_STAT, STATS,
  checkTeam, toSimulatorTeam, createRandomTeam, shuffle,
};
