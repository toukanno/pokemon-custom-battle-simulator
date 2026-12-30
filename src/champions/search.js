const { PRNG } = require('@pkmn/sim');
const { all: data } = require('./catalog');
const cpu = require('./cpu');
const { imagine, givesAway } = require('./guess');

/**
 * Look-ahead on the real battle engine.
 *
 * Where cpu.js values a choice with its own damage estimate, this plays the
 * choice out: for each thing it could do it copies the battle, enters the
 * choice, and lets two `hard` CPUs finish the game from there. The choice
 * whose games went best is the answer. In other words it asks "if both of us
 * played like `hard` from here on, which move should I make now?"
 *
 * What the side couldn't know is replaced by guesses in every copy before it
 * is played on (see guess.js). `open: true` skips that, so the search sees the
 * other side's real team, which is only fair for measuring.
 */

const DEFAULTS = { rollouts: 6, horizon: 30, open: false };
const WIN = 0.85; // what a win is worth; the rest is HP
const other = (sideId) => (sideId === 'p1' ? 'p2' : 'p1');

/** The choices a side has now, in the simulator's wording. `null` if it isn't asked anything. */
function options(table, sideId) {
  const request = table.request(sideId);
  if (!request) return null;
  if (request.teamPreview) return [];
  const side = table.side(sideId);
  const reviving = request.side.pokemon.some((pokemon) => pokemon.reviving);
  const [current] = side.active;
  const bench = side.pokemon.map((pokemon, index) => ({ pokemon, slot: index + 1 }))
    .filter(({ pokemon }) => (reviving ? pokemon.fainted : !pokemon.fainted && pokemon !== current))
    .map(({ slot }) => `switch ${slot}`);
  if (request.forceSwitch) return bench;

  const [active] = request.active;
  const usable = active.moves.filter((move) => !move.disabled);
  // Recharging and Struggle aren't choices.
  if (usable.length === 1 && !data.moves[usable[0].id]) return [`move ${usable[0].id}`];
  // Mega Evolution costs nothing, so the plain move isn't offered as a choice of its own.
  const moves = usable.map((move) => `move ${move.id}${active.canMegaEvo ? ' mega' : ''}`);
  return active.trapped || active.maybeTrapped ? moves : [...moves, ...bench];
}

/** A second battle in the same position, with dice of its own so it can't know how the real one will roll. */
function copy(table, random) {
  const choices = table.battle.inputLog
    .map((line) => /^>(p[12]) (.+)$/.exec(line))
    .filter(Boolean)
    .map(([, side, choice]) => [side, choice]);
  // match.js is loaded here, not at the top, so that it could use this file one day without a circle.
  const { Table } = require('./match');
  const next = new Table({ ...table.match, forfeited: undefined, turns: [{ phase: 'turn', ms: 0, elapsed: 0, choices }] });
  next.battle.prng = new PRNG(Array.from({ length: 4 }, () => Math.floor(random() * 65536)).join(','));
  for (const sideId of ['p1', 'p2']) for (const pokemon of next.side(sideId).pokemon) rerollDurations(pokemon, random);
  return next;
}

/**
 * The engine rolls how long sleep, confusion and moves such as Outrage last
 * when they begin. Nobody at the table knows that, so a copy rolls it again.
 */
function rerollDurations(pokemon, random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const { statusState, volatiles } = pokemon;
  // Rest always lasts the same.
  if (pokemon.status === 'slp' && statusState.source !== pokemon) {
    const slept = statusState.startTime - statusState.time;
    const starts = [2, 3, 3].filter((start) => start > slept);
    if (starts.length) {
      statusState.startTime = pick(starts);
      statusState.time = statusState.startTime - slept;
    }
  }
  if (volatiles.confusion) volatiles.confusion.time = pick([1, 2, 3, 4]);
  if (volatiles.lockedmove) volatiles.lockedmove.trueDuration = pick([1, 2]);
}

/** The share of its HP a side still has, fainted Pokémon included. */
function left(table, sideId) {
  const { pokemon } = table.side(sideId);
  return pokemon.reduce((sum, each) => sum + (each.fainted ? 0 : each.hp / each.maxhp), 0) / pokemon.length;
}

/** How the position looks to `sideId` when the game isn't over: its share of the HP still on the field. */
function standing(table, sideId) {
  const [mine, theirs] = [left(table, sideId), left(table, other(sideId))];
  return mine + theirs ? mine / (mine + theirs) : 0.5;
}

/**
 * Plays a copy on with two careful CPUs and says how it went for `sideId`,
 * from 0 to 1. Winning is most of it. The rest is HP: a win with more to spare
 * and a loss that came closer are worth a little more, which is what tells a
 * knockout now from one three turns later.
 */
function playOut(table, sideId, random, horizon) {
  const end = table.battle.turn + horizon;
  for (let step = 0; step < 200 && !table.battle.ended && table.battle.turn < end; step += 1) {
    const plan = ['p1', 'p2'].filter((side) => table.request(side)).map((side) => [side, cpu.choose(table, 'hard', random, side)]);
    for (const [side, choice] of plan) if (!table.battle.choose(side, choice)) table.battle.choose(side, 'default');
    table.readLog();
  }
  if (!table.battle.ended) return standing(table, sideId);
  const winner = table.battle.winner === 'player' ? 'p1' : table.battle.winner === 'opponent' ? 'p2' : null;
  if (!winner) return 0.5;
  return winner === sideId ? WIN + (1 - WIN) * left(table, sideId) : (1 - WIN) * (1 - left(table, other(sideId)));
}

/** A small seeded generator, so two choices can be tried against the same luck. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * How each of my choices went, from 0 to 1, in the order of `mine`.
 * `rollouts` games are played for each choice.
 */
function evaluate(table, sideId, random, settings = {}) {
  const { rollouts, horizon, open } = { ...DEFAULTS, ...settings };
  const mine = options(table, sideId);
  if (!mine?.length || (!open && givesAway(table, sideId))) return null;
  // Every choice meets the same luck and the same guesses in its nth game, which makes them easier to compare.
  const seeds = Array.from({ length: rollouts }, () => Math.floor(random() * 2 ** 32));
  const values = mine.map((choice) => {
    let sum = 0;
    for (const seed of seeds) {
      const dice = seeded(seed);
      const next = copy(table, dice);
      if (!open) imagine(next, sideId, dice);
      // A choice the engine turns down (a sealed move, say) is as bad as losing.
      if (!next.battle.choose(sideId, choice)) return 0;
      sum += playOut(next, sideId, dice, horizon);
    }
    return sum / rollouts;
  });
  return { mine, values };
}

function choose(table, random = Math.random, sideId = 'p2', settings = {}) {
  const mine = options(table, sideId);
  // Team preview and anything else without a real choice goes to the ordinary CPU.
  if (!mine?.length) return cpu.choose(table, 'hard', random, sideId);
  if (mine.length === 1) return mine[0];
  // So does a position whose copy would tell the search more than it may know.
  if (!settings.open && givesAway(table, sideId)) return cpu.choose(table, 'hard', random, sideId);
  const { values } = evaluate(table, sideId, random, settings);
  const best = Math.max(...values);
  const ties = mine.filter((_, index) => values[index] >= best - 1e-9);
  return ties[Math.floor(random() * ties.length)];
}

module.exports = { choose, evaluate, options, copy, rerollDurations, seeded };
