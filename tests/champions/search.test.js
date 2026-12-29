const { Table } = require('../../src/champions/match');
const search = require('../../src/champions/search');
const cpu = require('../../src/champions/cpu');
const { imagine, givesAway } = require('../../src/champions/guess');
const data = require('../../src/champions/data.json');
const { runArena } = require('../../scripts/cpu-arena');
const { TEAM, member, seededRandom } = require('./helpers');

const [, , SNORLAX, , , MILOTIC] = TEAM;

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

const position = (game, sideId) => game.side(sideId).pokemon.map((pokemon) => [pokemon.name, pokemon.species.id, pokemon.hp, pokemon.status, pokemon.item]);

test('a copy is in the same position but rolls its own dice', () => {
  const game = table(TEAM, TEAM, [['move earthquake', 'move earthquake'], ['move dragonclaw', 'switch 3']]);
  const next = search.copy(game, seededRandom(1));
  for (const sideId of ['p1', 'p2']) {
    expect(position(next, sideId)).toEqual(position(game, sideId));
    expect(next.logs[sideId].state).toEqual(game.logs[sideId].state);
    expect(next.request(sideId)).toEqual(game.request(sideId));
  }
  expect(next.battle.prng.getSeed()).not.toEqual(game.battle.prng.getSeed());
});

test('lists moves and switches in the simulator\'s wording', () => {
  const game = table(TEAM, TEAM);
  expect(search.options(game, 'p2')).toEqual(['move earthquake', 'move dragonclaw', 'move swordsdance', 'move protect', 'switch 2', 'switch 3']);
});

describe('guessing what the other side hides', () => {
  // A set nobody would expect: none of Garchomp's usual moves, an unusual item and a slow, bulky spread.
  const usual = data.species.garchomp.set;
  const odd = ['sandtomb', 'bulldoze', 'rocktomb', 'sandstorm'].filter((id) => !usual.moves.includes(id) && data.species.garchomp.moves.includes(id));
  const strange = member('garchomp', 'roughskin', 'shellbell', odd, { nature: 'relaxed', points: { hp: 32, def: 32 } });
  const hidden = [strange, member('snorlax', 'thickfat', 'chopleberry', ['bodyslam']), MILOTIC, TEAM[1], TEAM[3], TEAM[4]];

  test('the test set really is unusual', () => {
    expect(odd.length).toBeGreaterThanOrEqual(2);
  });

  test('moves, item and stats that were never shown are replaced by the usual ones', () => {
    const game = table(hidden, TEAM, [[`move ${odd[0]}`, 'move protect']]);
    const next = search.copy(game, seededRandom(2));
    imagine(next, 'p2', seededRandom(3));
    const [active] = next.side('p1').active;
    const moves = active.moveSlots.map((slot) => slot.id);
    // The move it used stays; the ones it didn't can't be known.
    expect(moves).toContain(odd[0]);
    for (const id of odd.slice(1)) expect(moves).not.toContain(id);
    for (const id of moves.filter((move) => move !== odd[0])) expect(usual.moves).toContain(id);
    expect(active.item).not.toBe('shellbell');
    expect(active.set.nature).not.toBe('Relaxed');
    // It still has all of its HP, on the guessed scale.
    expect(active.hp).toBe(active.maxhp);
    expect(next.request('p1').active[0].moves.map((move) => move.id)).toEqual(moves);
  });

  test('a Pokémon that hasn\'t come out is one of the unseen species, with its usual set', () => {
    const game = table(hidden, TEAM);
    const seen = new Set();
    for (let seed = 0; seed < 30; seed += 1) {
      const next = search.copy(game, seededRandom(seed));
      imagine(next, 'p2', seededRandom(seed + 100));
      const [, ...bench] = next.side('p1').pokemon;
      expect(new Set(bench.map((pokemon) => pokemon.name)).size).toBe(2);
      for (const pokemon of bench) {
        const index = Number(pokemon.name);
        expect(index).not.toBe(0);
        expect(pokemon.species.id).toBe(hidden[index].species);
        expect(pokemon.moveSlots.map((slot) => slot.id)).toEqual(data.species[pokemon.species.id].set.moves);
        expect(pokemon.item).not.toBe('chopleberry');
        seen.add(index);
      }
    }
    // Over many guesses every unseen member gets its turn, not only the two that were really chosen.
    expect(seen.size).toBe(5);
  });

  test('the search comes to the same values whatever the other side is hiding', () => {
    const start = (player, order) => {
      const game = new Table({ seed: [1, 2, 3, 4], player, opponent: TEAM, turns: [], difficulty: 'hard' });
      game.choose('p1', order);
      game.choose('p2', 'team 123');
      game.readLog();
      return game;
    };
    // The same six species with other moves, items and points, and another two in the back.
    const plain = [member('garchomp', 'roughskin', 'lifeorb', usual.moves), ...hidden.slice(1)];
    const [one, two] = [start(hidden, 'team 123'), start(plain, 'team 156')];
    expect(one.logs.p2.state).toEqual(two.logs.p2.state);
    // The engine settles at the start who can Mega Evolve, from the item it really holds.
    const three = start([{ ...plain[0], item: 'garchompite' }, ...plain.slice(1)], 'team 123');
    expect(one.logs.p2.state).toEqual(three.logs.p2.state);
    const values = (game) => search.evaluate(game, 'p2', seededRandom(6), { rollouts: 4 }).values;
    expect(values(two)).toEqual(values(one));
    expect(values(three)).toEqual(values(one));
  });

  test('being locked in by an item that was never shown is not given away', () => {
    const scarfed = member('garchomp', 'roughskin', 'choicescarf', ['earthquake', 'dragonclaw'], { nature: 'jolly', points: { atk: 32, spe: 32 } });
    const game = table([scarfed, SNORLAX, MILOTIC], TEAM, [['move dragonclaw', 'move protect']]);
    expect(game.request('p1').active[0].moves.filter((move) => !move.disabled)).toHaveLength(1);
    const next = search.copy(game, seededRandom(2));
    imagine(next, 'p2', seededRandom(3));
    expect(next.side('p1').active[0].item).not.toBe('choicescarf');
    expect(next.request('p1').active[0].moves.filter((move) => !move.disabled)).toHaveLength(4);
  });

  test('a copy does not know how long sleep will last', () => {
    const sleepy = [member('garchomp', 'roughskin', null, ['protect']), SNORLAX, MILOTIC];
    const lengths = new Set();
    const game = table(sleepy, TEAM);
    game.side('p1').active[0].setStatus('slp', game.side('p2').active[0]);
    for (let seed = 0; seed < 20; seed += 1) {
      search.rerollDurations(game.side('p1').active[0], seededRandom(seed * 7919));
      lengths.add(game.side('p1').active[0].statusState.time);
    }
    expect([...lengths].sort()).toEqual([2, 3]);
  });

  test('notices when the other side has already entered its move for the turn', () => {
    const pivot = member('scizor', 'technician', null, ['uturn'], { nature: 'jolly', points: { spe: 32 } });
    const slow = member('snorlax', 'thickfat', null, ['bodyslam']);
    const game = table([slow, TEAM[0], MILOTIC], [pivot, TEAM[0], MILOTIC]);
    expect(givesAway(game, 'p2')).toBe(false);
    game.choose('p1', 'move bodyslam');
    game.choose('p2', 'move uturn');
    game.readLog();
    // Scizor is leaving, and Body Slam is still to come.
    expect(game.request('p2').forceSwitch).toBeTruthy();
    expect(givesAway(game, 'p2')).toBe(true);
    expect(search.choose(game, seededRandom(1), 'p2')).toMatch(/^switch [23]$/);
  });

  test('a guessed battle can be played to the end', () => {
    const nonBinding = odd.find((id) => id !== 'sandtomb');
    expect(nonBinding).toBeTruthy();
    const game = table(hidden, TEAM, [[`move ${nonBinding}`, 'move earthquake']]);
    for (let seed = 0; seed < 10; seed += 1) {
      const dice = seededRandom(seed);
      const next = search.copy(game, dice);
      imagine(next, 'p2', dice);
      const result = search.evaluate(next, 'p2', dice, { rollouts: 1 });
      expect(result.values.length).toBeGreaterThan(0);
      for (const value of result.values) expect(value).toBeGreaterThanOrEqual(0);
    }
  });
});

test('plays whole games with choices the engine accepts, and beats the careless CPU', () => {
  const agent = { name: 'search', choose: (game, random, sideId) => search.choose(game, random, sideId, { rollouts: 2 }) };
  const result = runArena({ a: agent, b: 'easy', games: 4, seed: 2 });
  expect(result.rejected).toBe(0);
  expect(result.winsA).toBeGreaterThanOrEqual(3);
});

test('binding moves never expose remaining duration to closed search, from either seat', () => {
  const trapper = member('garchomp', 'roughskin', null, ['sandtomb', 'dragonclaw'], { nature: 'jolly', points: { spe: 32 } });
  const target = member('snorlax', 'thickfat', null, ['curse', 'bodyslam']);
  const game = table([trapper, SNORLAX, MILOTIC], [target, TEAM[0], MILOTIC], [['move sandtomb', 'move curse']]);
  const bound = game.side('p2').active[0].volatiles.partiallytrapped;
  expect(bound).toBeTruthy();
  // Same visible state, different private time: only the ordinary CPU may choose.
  for (const remaining of [1, 4]) {
    bound.duration = remaining;
    for (const sideId of ['p1', 'p2']) {
      expect(givesAway(game, sideId)).toBe(true);
      expect(search.evaluate(game, sideId, seededRandom(6), { rollouts: 1 })).toBeNull();
      expect(search.choose(game, seededRandom(7), sideId)).toEqual(cpu.choose(game, 'hard', seededRandom(7), sideId));
    }
  }
  expect(search.evaluate(game, 'p1', seededRandom(6), { rollouts: 1, open: true })).not.toBeNull();
});

test('hands team preview to the ordinary CPU', () => {
  const game = new Table({ seed: [1, 2, 3, 4], player: TEAM, opponent: TEAM, turns: [], difficulty: 'hard' });
  expect(search.choose(game, seededRandom(5), 'p2')).toMatch(/^team [1-6]{3}$/);
});

test('the arena counts every game and repeats exactly with the same seed', () => {
  const first = runArena({ a: 'hard', b: 'easy', games: 20, seed: 3 });
  expect(first.winsA + first.winsB + first.draws).toBe(20);
  expect(first.winsA).toBeGreaterThan(first.winsB);
  const { secondsPerGame, ...again } = runArena({ a: 'hard', b: 'easy', games: 20, seed: 3 });
  expect(first).toMatchObject(again);
});
