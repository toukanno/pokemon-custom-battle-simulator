#!/usr/bin/env node
/**
 * Plays CPU against CPU many times and reports how often each one wins.
 *
 *   node scripts/cpu-arena.js --a hard --b normal --games 400 --seed 1
 *
 * `--a` and `--b` take a difficulty (easy, normal, hard) or the path of a
 * module that exports `choose(table, random, sideId)` and returns a choice in
 * the simulator's wording, such as `move earthquake` or `switch 2`. From code,
 * `runArena` also takes such a module itself.
 *
 * Games come in pairs: the same two random teams and the same battle seed,
 * played once from each seat. That takes the luck of the team draw out of
 * the comparison, so an odd `--games` is rounded up.
 *
 * `--teams usual` (the default) gives every Pokémon its usual set. With
 * `--teams varied` about half of the moves, items and stat spreads are swapped
 * for something else it could legally run, to see how a CPU copes with sets
 * it didn't expect.
 */
const path = require('node:path');
const { Table } = require('../src/champions/match');
const { createRandomTeam, checkTeam, shuffle } = require('../src/champions/team');
const data = require('../src/champions/data.json');
const cpu = require('../src/champions/cpu');
const { seeded: seededRandom } = require('../src/champions/search');

const MAX_STEPS = 400;

const SPARE_ITEMS = ['leftovers', 'sitrusberry', 'lumberry', 'lifeorb', 'focussash', 'scopelens', 'shellbell', 'choicescarf', 'rockyhelmet'].filter((id) => data.items[id]);
const SPARE_SPREADS = [
  { nature: 'bold', points: { hp: 32, def: 32, spd: 2 } }, { nature: 'careful', points: { hp: 32, spd: 32, def: 2 } },
  { nature: 'adamant', points: { hp: 32, atk: 32, spe: 2 } }, { nature: 'modest', points: { hp: 32, spa: 32, spe: 2 } },
];

/** A team in which about half of what the usual sets say has been swapped for something else that is legal. */
function vary(team, random) {
  const items = new Set(team.map(({ item }) => item));
  const varied = team.map((member) => {
    const next = structuredClone(member);
    const learnable = shuffle(data.species[member.species].moves.filter((id) => !member.moves.includes(id)), random);
    next.moves = member.moves.map((id) => (random() < 0.5 && learnable.length ? learnable.pop() : id));
    if (!data.items[member.item]?.mega && random() < 0.5) {
      const item = shuffle(SPARE_ITEMS, random).find((id) => !items.has(id));
      if (item) { items.delete(member.item); items.add(item); next.item = item; }
    }
    if (random() < 0.5) Object.assign(next, structuredClone(SPARE_SPREADS[Math.floor(random() * SPARE_SPREADS.length)]));
    return next;
  });
  // Some moves can't be combined; fall back to the usual sets for a team the rules turn down.
  return checkTeam(varied).team ?? team;
}

function loadAgent(name) {
  if (typeof name === 'object') return name;
  if (cpu.isDifficulty(name)) return { name, choose: (table, random, sideId) => cpu.choose(table, name, random, sideId) };
  const agent = require(path.resolve(process.cwd(), name));
  if (typeof agent.choose !== 'function') throw new Error(`${name} must export choose(table, random, sideId)`);
  return { name: agent.name ?? path.basename(name, '.js'), choose: agent.choose };
}

/** One battle. Returns the winning seat ('p1', 'p2' or null) and how long it took. */
function playGame({ teams, seed, seats, random }) {
  const table = new Table({ seed, player: teams[0], opponent: teams[1], turns: [], difficulty: 'hard' });
  let rejected = 0;
  for (let step = 0; step < MAX_STEPS && !table.battle.ended; step += 1) {
    // Both choose before either choice is entered, as in a real turn.
    const plan = ['p1', 'p2'].filter((side) => table.request(side)).map((side) => [side, seats[side].choose(table, random, side)]);
    for (const [side, choice] of plan) {
      if (table.battle.choose(side, choice)) continue;
      rejected += 1;
      table.battle.choose(side, 'default');
    }
    table.readLog();
  }
  const { winner } = table.battle;
  return { winner: winner === 'player' ? 'p1' : winner === 'opponent' ? 'p2' : null, turns: table.battle.turn, rejected };
}

/** The 95% Wilson interval of a share. */
function interval(wins, total) {
  if (!total) return [0, 1];
  const z = 1.96;
  const share = wins / total;
  const centre = share + (z * z) / (2 * total);
  const spread = z * Math.sqrt((share * (1 - share)) / total + (z * z) / (4 * total * total));
  const scale = 1 + (z * z) / total;
  return [(centre - spread) / scale, (centre + spread) / scale];
}

function runArena({ a, b, games = 400, seed = 1, teams: kind = 'usual', onGame } = {}) {
  const agents = [loadAgent(a), loadAgent(b)];
  const pairs = Math.ceil(games / 2);
  const totals = { winsA: 0, winsB: 0, draws: 0, turns: 0, rejected: 0, games: pairs * 2 };
  const started = Date.now();
  for (let pair = 0; pair < pairs; pair += 1) {
    const draw = seededRandom(seed * 100003 + pair);
    const usual = [createRandomTeam(draw), createRandomTeam(draw)];
    const teams = kind === 'varied' ? usual.map((team) => vary(team, draw)) : usual;
    const battleSeed = Array.from({ length: 4 }, () => Math.floor(draw() * 65536));
    for (const swapped of [false, true]) {
      const seats = swapped ? { p1: agents[1], p2: agents[0] } : { p1: agents[0], p2: agents[1] };
      const random = seededRandom(seed * 7919 + pair * 2 + (swapped ? 1 : 0));
      const game = playGame({ teams, seed: battleSeed, seats, random });
      if (!game.winner) totals.draws += 1;
      else if ((game.winner === 'p1') !== swapped) totals.winsA += 1;
      else totals.winsB += 1;
      totals.turns += game.turns;
      totals.rejected += game.rejected;
      onGame?.(totals);
    }
  }
  const decided = totals.winsA + totals.winsB;
  return {
    a: agents[0].name, b: agents[1].name, seed, teams: kind, ...totals,
    // Draws are left out of the share.
    share: decided ? totals.winsA / decided : null,
    interval: interval(totals.winsA, decided),
    averageTurns: totals.turns / totals.games,
    secondsPerGame: (Date.now() - started) / 1000 / totals.games,
  };
}

function readArguments(list) {
  const options = { a: 'hard', b: 'normal', games: 400, seed: 1, teams: 'usual', json: false };
  for (let i = 0; i < list.length; i += 1) {
    const key = list[i].replace(/^--/, '');
    if (key === 'json') options.json = true;
    else if (key in options && list[i + 1] !== undefined) {
      const value = list[i += 1];
      options[key] = ['games', 'seed'].includes(key) ? Number(value) : value;
    } else throw new Error(`Unknown option: ${list[i]}`);
  }
  if (!Number.isInteger(options.games) || options.games < 1 || !Number.isInteger(options.seed)) throw new Error('--games and --seed take whole numbers');
  if (!['usual', 'varied'].includes(options.teams)) throw new Error('--teams takes usual or varied');
  return options;
}

if (require.main === module) {
  const options = readArguments(process.argv.slice(2));
  const result = runArena(options);
  if (options.json) console.log(JSON.stringify(result));
  else {
    const percent = (value) => `${(value * 100).toFixed(1)}%`;
    console.log(`${result.a} vs ${result.b}: ${result.games} games, seed ${result.seed}, ${result.teams} teams`);
    console.log(`  ${result.a} won ${result.winsA}, ${result.b} won ${result.winsB}, draws ${result.draws}`);
    if (result.share !== null) console.log(`  ${result.a} wins ${percent(result.share)} (95% interval ${percent(result.interval[0])} to ${percent(result.interval[1])})`);
    console.log(`  ${result.averageTurns.toFixed(1)} turns and ${result.secondsPerGame.toFixed(2)} s a game${result.rejected ? `, ${result.rejected} choices turned down` : ''}`);
  }
}

module.exports = { runArena, vary, interval };
