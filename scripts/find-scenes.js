#!/usr/bin/env node
/**
 * Looks for scenes with one clearly best choice, for the quiz of the client.
 *
 *   node scripts/find-scenes.js --seconds 600 --seed 1 --out scenes-1.json
 *
 * The CPU plays random teams against each other. In the middle of a match each
 * choice of the first side is played on many times, with other luck every time
 * and the CPU choosing everything after it. A scene is kept when the best
 * choice wins much more often than the next one. Nothing in it is taken from
 * anybody's match.
 */
const fs = require('node:fs');
const { Table, encode, reviewMatch, VERSION } = require('../src/champions/match');
const { createRandomTeam } = require('../src/champions/team');
const cpu = require('../src/champions/cpu');
const { seeded } = require('../src/champions/search');

const FIRST_LOOK = 10; // games for each choice, to drop most scenes cheaply
const CLOSER_LOOK = 60;
const MIN_BEST = 0.62;
const MIN_GAP = 0.22;

const option = (name, fallback) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : fallback);
const seconds = Number(option('seconds', 60));
const seed = Number(option('seed', 1));
const random = seeded(seed);
const newSeed = () => Array.from({ length: 4 }, () => Math.floor(random() * 65536));

/** Lets the CPU play both sides on. Returns the winner's name. */
function finish(table) {
  for (let step = 0; step < 300 && !table.battle.ended; step += 1) {
    const sides = ['p1', 'p2'].filter((side) => table.request(side));
    const plans = sides.map((side) => cpu.choose(table, 'hard', random, side));
    sides.forEach((side, index) => {
      if (!table.battle.choose(side, plans[index])) table.battle.choose(side, 'default');
    });
    table.readLog();
  }
  return table.battle.winner;
}

/** How often a choice wins when everything after it is up to the CPU and to chance. */
function tryChoice(match, choice, games) {
  let wins = 0;
  for (let game = 0; game < games; game += 1) {
    const table = new Table(match);
    table.battle.resetRNG(newSeed().join(','));
    const answer = table.request('p2') && cpu.choose(table, 'hard', random, 'p2');
    if (!table.battle.choose('p1', choice)) return null;
    if (answer && !table.battle.choose('p2', answer)) table.battle.choose('p2', 'default');
    table.readLog();
    if (finish(table) === 'player') wins += 1;
  }
  return wins / games;
}

function choicesOf(match) {
  const { options } = reviewMatch({ battleId: encode(match), step: match.turns.length });
  const table = new Table(match);
  if (options?.type !== 'move') return [];
  return [
    ...options.moves.filter(({ disabled }) => !disabled).map(({ id }) => ({ action: { type: 'move', move: id }, choice: `move ${id}` })),
    ...(options.canMega ? options.moves.filter(({ disabled }) => !disabled).map(({ id }) => ({ action: { type: 'move', move: id, mega: true }, choice: `move ${id} mega` })) : []),
    ...options.switches.map((index) => ({ action: { type: 'switch', index }, choice: `switch ${table.slotOf('p1', index)}` })),
  ];
}

/** A scene from the middle of a match, or null. */
function playToScene() {
  const match = { version: VERSION, seed: newSeed(), difficulty: 'hard', player: createRandomTeam(random, 1.5), opponent: createRandomTeam(random, 1.5), turns: [] };
  const stop = 3 + Math.floor(random() * 8);
  const table = new Table(match);
  for (let step = 0; step < 60 && !table.battle.ended; step += 1) {
    const sides = ['p1', 'p2'].filter((side) => table.request(side));
    const { teamPreview, forceSwitch } = table.request(sides[0]);
    if (!teamPreview && !forceSwitch && sides.length === 2 && table.battle.turn >= stop) return match;
    const plans = sides.map((side) => cpu.choose(table, 'hard', random, side));
    const choices = [];
    for (const [index, side] of sides.entries()) {
      if (!table.battle.choose(side, plans[index])) return null;
      choices.push([side, plans[index]]);
    }
    table.readLog();
    match.turns.push({ phase: teamPreview ? 'select' : forceSwitch ? 'switch' : 'turn', ms: 0, elapsed: 0, choices });
  }
  return null;
}

const rank = (list) => list.filter(({ share }) => share !== null).sort((a, b) => b.share - a.share);
const found = [];
const end = Date.now() + seconds * 1000;
let looked = 0;
while (Date.now() < end) {
  const match = playToScene();
  if (!match) continue;
  const choices = choicesOf(match);
  if (choices.length < 4) continue;
  looked += 1;
  const rough = rank(choices.map((entry) => ({ ...entry, share: tryChoice(match, entry.choice, FIRST_LOOK) })));
  // A choice that can't be made after all gives away what the opponent hides.
  if (rough.length < choices.length || rough[0].share < MIN_BEST || rough[0].share - rough[1].share < MIN_GAP - 0.05) continue;
  const close = rank(rough.map((entry) => ({ ...entry, share: tryChoice(match, entry.choice, CLOSER_LOOK) })));
  if (close[0].share < MIN_BEST || close[0].share - close[1].share < MIN_GAP) continue;
  // The same move with and without a Mega Evolution isn't much of a question.
  if (close[0].action.move && close[0].action.move === close[1].action.move) continue;
  found.push({ match, answers: close.map(({ action, share }) => ({ ...action, share: Math.round(share * 100) })) });
  fs.writeFileSync(option('out', 'scenes.json'), JSON.stringify(found));
  console.log(looked, found.length, close.map(({ choice, share }) => `${choice} ${Math.round(share * 100)}`).join(', '));
}
console.log(`looked at ${looked}, kept ${found.length}`);
