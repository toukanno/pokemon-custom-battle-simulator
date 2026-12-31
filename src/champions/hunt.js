const { all } = require('./catalog');
const { species: ORIGINALS, stats: LIMITS } = require('./originals.json');
const { MatchError, startMatch } = require('./match');
const { createMonsters } = require('./monsters');
const { createRandomTeam, shuffle } = require('./team');

/**
 * 捕食モード: a run of ten matches, three against three. One member of the
 * team is an original that starts as next to nothing and takes one thing from
 * an opponent after every win (client/src/utils/hunt.js); the other two are
 * borrowed. The server makes up who is met.
 */
const GOAL = 10;
const sum = (stats) => stats.reduce((so, value) => so + value, 0);

// What is met after so many wins: ordinary Pokémon with base stats up to a total, then monsters.
const STAGES = [
  { upTo: 330, difficulty: 'easy' }, { upTo: 390, difficulty: 'easy' }, { upTo: 430, difficulty: 'easy' },
  { upTo: 470, difficulty: 'normal' }, { upTo: 500, difficulty: 'normal' }, { upTo: 540, difficulty: 'normal' },
  { monsters: 1, tame: true, total: [1000, 1000], difficulty: 'easy' }, { monsters: 1, tame: true, total: [1000, 1200], difficulty: 'easy' },
  { monsters: 1, total: [1000, 1300], difficulty: 'normal' }, { monsters: 2, total: [1000, 1300], difficulty: 'normal' },
];

/** The one that is raised, as it is at the start: 180 in all and a single move. */
const createHunter = (id) => ({
  species: id, name: ORIGINALS[id].ja, types: ['normal'], baseStats: [30, 30, 30, 30, 30, 30], ability: 'runaway', item: 'focussash', nature: 'hardy', points: { hp: 32, spe: 32 }, moves: ['tackle'], tera: 'normal',
});

/** Ordinary Pokémon whose base stats come to no more than `upTo`, and to not much less. */
function createWeak(upTo, count, random) {
  const team = [];
  const taken = new Set();
  const able = Object.entries(all.species).filter(([, { kind, original, items, stats, set }]) => !kind && !original && !items && set.moves.length === 4 && sum(stats) <= upTo && sum(stats) > upTo - 90);
  for (const [id, { num, set: { items, ...set } }] of shuffle(able, random)) {
    if (team.length === count) break;
    const item = items.find((entry) => !taken.has(entry) && !all.items[entry]?.mega) ?? null;
    if (taken.has(num)) continue;
    taken.add(num).add(item);
    team.push({ species: id, item, ...structuredClone(set), tera: all.tera[id] });
  }
  return team;
}

/** Three opponents for the match after `wins` wins. */
function createPrey(wins, random = Math.random) {
  const { upTo, monsters = 0, total, tame } = STAGES[wins];
  if (upTo) return createWeak(upTo, 3, random);
  const others = createRandomTeam(random, 1, 'all', 'singles', ['original', 'originallegend']).slice(0, 3 - monsters);
  return shuffle([...others, ...createMonsters(monsters, others, random, { total, tame })], random);
}

/** The team a run begins with: the hunter and two that are borrowed. */
function startHunt({ species } = {}, random = Math.random) {
  if (typeof species !== 'string' || !Object.hasOwn(ORIGINALS, species)) throw new MatchError(400, '育てるオリジナルを選んでください。');
  const borrowed = createRandomTeam(random, 1, 'all', 'singles', ['original', 'originallegend']).filter(({ item }) => item !== 'focussash').slice(0, 2);
  return { team: [createHunter(species), ...borrowed] };
}

/** The next match of a run. */
function meetPrey({ team, wins } = {}, random = Math.random) {
  if (!Number.isInteger(wins) || wins < 0 || wins >= GOAL) throw new MatchError(400, '勝ち抜いた数が正しくありません。');
  const { difficulty, monsters } = STAGES[wins];
  return startMatch({ team, opponentTeam: createPrey(wins, random), pool: 'all', difficulty, monsters: Boolean(monsters) }, random);
}

module.exports = { GOAL, STAGES, LIMITS, createHunter, createPrey, startHunt, meetPrey };
