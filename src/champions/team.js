const { dex, createValidator } = require('./dex');
const data = require('./data.json');

const TEAM_SIZE = { min: 3, max: 6 };
const PICK_SIZE = 3;
const MAX_POINTS = 66;
const MAX_POINTS_PER_STAT = 32;
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const has = (table, id) => typeof id === 'string' && Object.hasOwn(table, id);

/** Returns a clean copy of one team member, or a message saying what's wrong. */
function checkMember(input) {
  if (!isRecord(input) || !has(data.species, input.species)) return { error: '使えないポケモンが含まれています。' };
  const species = data.species[input.species];
  const fail = (message) => ({ error: `${species.ja}：${message}` });

  if (!species.abilities.includes(input.ability)) return fail('この特性は持てません。');
  if (input.item !== null && input.item !== undefined && !has(data.items, input.item)) return fail('この持ち物は使えません。');
  if (typeof input.nature !== 'string' || !dex.natures.get(input.nature).exists) return fail('性格が正しくありません。');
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

  return {
    member: {
      species: input.species, ability: input.ability, item: input.item ?? null, nature: input.nature.toLowerCase(),
      points: Object.fromEntries(STATS.map((stat, index) => [stat, values[index]])), moves: [...moves],
    },
  };
}

/** Checks a whole team against the regulation. */
function checkTeam(input) {
  if (!Array.isArray(input) || input.length < TEAM_SIZE.min || input.length > TEAM_SIZE.max) {
    return { errors: [`ポケモンは${TEAM_SIZE.min}〜${TEAM_SIZE.max}匹選んでください。`] };
  }
  const checked = input.map(checkMember);
  const errors = checked.flatMap(({ error }) => error ?? []);
  if (errors.length) return { errors };

  const team = checked.map(({ member }) => member);
  // Forms share a Pokédex number, so two Rotom forms count as the same Pokémon.
  const numbers = team.map(({ species }) => data.species[species].num);
  if (new Set(numbers).size !== numbers.length) errors.push('同じポケモンは1匹までです。');
  const items = team.flatMap(({ item }) => item ?? []);
  if (new Set(items).size !== items.length) errors.push('同じ持ち物は1つまでです。');
  if (errors.length) return { errors };

  // The simulator knows rules this file doesn't, such as moves that can't be
  // combined, so it has the last word.
  const problems = createValidator().validateTeam(toSimulatorTeam(team));
  if (problems) return { errors: ['レギュレーションで使えない組み合わせがあります。'], problems };
  return { team };
}

/** Members are named by their index, which is how battleLog.js tells them apart. */
function toSimulatorTeam(team) {
  return team.map((member, index) => ({
    name: String(index),
    species: data.species[member.species].name,
    ability: dex.abilities.get(member.ability).name,
    item: member.item ? dex.items.get(member.item).name : '',
    moves: member.moves.map((id) => dex.moves.get(id).name),
    nature: dex.natures.get(member.nature).name,
    evs: { ...member.points },
    ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    level: 50,
    gender: '',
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

/** A random legal team built from each species' default set. */
function createRandomTeam(random = Math.random) {
  const team = [];
  const numbers = new Set();
  const items = new Set();
  const megaStones = new Map();
  for (const [id, item] of Object.entries(data.items)) {
    for (const species of Object.keys(item.mega ?? {})) megaStones.set(species, [...(megaStones.get(species) ?? []), id]);
  }

  for (const [speciesId, species] of shuffle(Object.entries(data.species), random)) {
    if (team.length === TEAM_SIZE.max) break;
    const { items: preferred, ...set } = species.set;
    const total = species.stats.reduce((sum, value) => sum + value, 0);
    const stones = megaStones.get(speciesId) ?? [];
    const needsMega = !team.some(({ item }) => data.items[item]?.mega);
    if (numbers.has(species.num) || set.moves.length < 4 || (total < 480 && !(needsMega && stones.length))) continue;
    // The last place is kept for a Pokémon that can Mega Evolve.
    if (team.length === TEAM_SIZE.max - 1 && needsMega && !stones.length) continue;
    const pool = needsMega && stones.length ? shuffle(stones, random) : [...preferred, 'leftovers', 'sitrusberry', 'focussash', 'lumberry', 'scopelens', 'shellbell'];
    const item = pool.find((id) => !items.has(id));
    if (!item) continue;
    numbers.add(species.num);
    items.add(item);
    team.push({ species: speciesId, item, ...structuredClone(species.megaSets?.[item] ?? set) });
  }
  return shuffle(team, random);
}

module.exports = {
  TEAM_SIZE, PICK_SIZE, MAX_POINTS, MAX_POINTS_PER_STAT, STATS,
  checkTeam, toSimulatorTeam, createRandomTeam, shuffle,
};
