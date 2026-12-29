const { Table } = require('../../src/champions/match');
const { createRandomTeam } = require('../../src/champions/team');
const cpu = require('../../src/champions/cpu');
const { TEAM, member, seededRandom } = require('./helpers');

const [GARCHOMP, , SNORLAX, , , MILOTIC] = TEAM;
const HARMLESS = member('snorlax', 'thickfat', null, ['rest', 'curse']);

/** A battle with both sides' first three sent out, after the given turns. */
function table(player, opponent, turns = []) {
  const game = new Table({ seed: [1, 2, 3, 4], player, opponent, turns: [], difficulty: 'hard' });
  for (const [p1, p2] of [['team 123', 'team 123'], ...turns]) {
    game.choose('p1', p1);
    game.choose('p2', p2);
    game.readLog();
  }
  return game;
}

const answer = (game) => cpu.choose(game, 'hard', () => 0);

test('takes the knockout instead of setting up', () => {
  const mine = member('garchomp', 'roughskin', null, ['swordsdance', 'earthquake', 'protect'], { nature: 'jolly', points: { atk: 32, spe: 32 } });
  const heatran = member('heatran', 'flashfire', null, ['protect', 'flashcannon']);
  expect(answer(table([heatran, SNORLAX, MILOTIC], [mine, SNORLAX, MILOTIC]))).toBe('move earthquake');
});

test('does not use a move the opponent is immune to when another one works', () => {
  const mine = member('garchomp', 'roughskin', null, ['earthquake', 'dragonclaw']);
  const charizard = member('charizard', 'blaze', null, ['airslash']);
  expect(answer(table([charizard, SNORLAX, MILOTIC], [mine, SNORLAX, MILOTIC]))).not.toBe('move earthquake');
});

test('does not heal at full HP or repeat a status that is already there', () => {
  const mine = member('milotic', 'marvelscale', null, ['recover', 'hypnosis', 'surf']);
  const game = table([HARMLESS, GARCHOMP, member('gengar', 'cursedbody', null, ['shadowball'])], [mine, GARCHOMP, member('gengar', 'cursedbody', null, ['shadowball'])]);
  expect(answer(game)).not.toBe('move recover');
  game.side('p1').active[0].setStatus('slp');
  game.readLog();
  expect(['move surf', 'switch 2', 'switch 3']).toContain(answer(game));
});

test('leaves a hopeless matchup for a Pokémon that resists the attack', () => {
  const garchomp = member('garchomp', 'roughskin', null, ['dragonclaw'], { nature: 'jolly', points: { atk: 32, spe: 32 } });
  const dragon = member('dragonite', 'innerfocus', null, ['hurricane']);
  const clefable = member('clefable', 'magicguard', null, ['moonblast']);
  // After one turn the CPU has seen Dragon Claw. Attacking back is fine too if it finishes the job.
  const game = table([garchomp, SNORLAX, MILOTIC], [dragon, clefable, SNORLAX], [['move dragonclaw', 'move hurricane']]);
  expect(['switch 2', 'move hurricane']).toContain(answer(game));
});

test('answers with a move that is not in the data, such as recharging', () => {
  const mine = member('snorlax', 'thickfat', null, ['hyperbeam']);
  const game = table([member('garchomp', 'roughskin', null, ['protect', 'swordsdance']), SNORLAX, MILOTIC], [mine, GARCHOMP, MILOTIC], [['move swordsdance', 'move hyperbeam']]);
  const { active } = game.request('p2');
  if (active[0].moves[0].id === 'recharge') expect(answer(game)).toBe('move recharge');
});

test.each([['hard', 'easy', 0.75], ['hard', 'normal', 0.52], ['normal', 'easy', 0.6]])('%s beats %s', (better, worse, share) => {
  let wins = 0;
  const matches = 60;
  for (let match = 0; match < matches; match += 1) {
    const random = seededRandom(1000 + (match >> 1));
    const teams = [createRandomTeam(random), createRandomTeam(random)];
    const swap = match % 2;
    const game = new Table({ seed: [match >> 1, 5, 6, 7], player: teams[0], opponent: teams[1], turns: [], difficulty: 'hard' });
    const levels = swap ? { p1: worse, p2: better } : { p1: better, p2: worse };
    for (let step = 0; step < 300 && !game.battle.ended; step += 1) {
      const plan = ['p1', 'p2'].filter((side) => game.request(side)).map((side) => [side, cpu.choose(game, levels[side], random, side)]);
      for (const [side, choice] of plan) if (!game.battle.choose(side, choice)) game.battle.choose(side, 'default');
      game.readLog();
    }
    if (game.battle.winner === (swap ? 'opponent' : 'player')) wins += 1;
  }
  expect(wins / matches).toBeGreaterThan(share);
});

test('a draining move does not save a Pokémon that faints before using it', () => {
  // Garchomp is faster and knocks Conkeldurr out; only the priority move gets to act.
  const mine = member('conkeldurr', 'guts', null, ['drainpunch', 'machpunch'], { nature: 'adamant', points: { atk: 32 } });
  const garchomp = member('garchomp', 'roughskin', null, ['earthquake'], { nature: 'jolly', points: { atk: 32, spe: 32 } });
  const game = table([garchomp, SNORLAX, MILOTIC], [mine, SNORLAX, MILOTIC], [['move earthquake', 'move machpunch']]);
  const [active] = game.side('p2').active;
  active.sethp(20);
  for (const pokemon of game.side('p2').pokemon.slice(1)) pokemon.sethp(1);
  expect(answer(game)).toBe('move machpunch');
});

test('Purifying Salt halves Ghost damage once', () => {
  const { estimate } = require('../../src/champions/estimate');
  const pokemon = (ability) => ({ species: 'garganacl', types: ['rock'], stats: { hp: 175, atk: 120, def: 150, spa: 65, spd: 110, spe: 55 }, hp: 175, status: null, boosts: {}, item: null, ability });
  const state = { weather: null, fields: [] };
  const damage = (ability) => estimate('shadowball', pokemon('sturdy'), pokemon(ability), state);
  expect(damage('purifyingsalt') / damage('sturdy')).toBeCloseTo(0.5);
});

test('takes a stronger opponent down with it, but not twice in a row', () => {
  const gengar = member('gengar', 'cursedbody', null, ['destinybond', 'willowisp']);
  const game = table([member('snorlax', 'thickfat', null, ['crunch', 'protect'])], [gengar]);
  game.side('p2').active[0].hp = 5;
  expect(answer(game)).toBe('move destinybond');
  game.choose('p1', 'move protect');
  game.choose('p2', 'move destinybond');
  game.readLog();
  expect(answer(game)).toBe('move willowisp');
});

test('holds the opponent to a harmless move once it has used one', () => {
  const wall = member('dondozo', 'unaware', 'leftovers', ['curse', 'wavecrash']);
  const mine = member('ninetalesalola', 'snowwarning', null, ['encore', 'leer']);
  expect(answer(table([wall], [mine]))).not.toBe('move encore');
  expect(answer(table([wall], [mine], [['move curse', 'move leer']]))).toBe('move encore');
});
