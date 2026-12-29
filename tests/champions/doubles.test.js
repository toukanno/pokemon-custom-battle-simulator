const { startMatch, playTurn } = require('../../src/champions/match');
const { STYLES, checkTeam, createRandomTeam } = require('../../src/champions/team');
const doubles = require('../../src/champions/data-doubles.json');
const data = require('../../src/champions/data.json');
const { TEAM, member, act, seededRandom } = require('./helpers');

/** A double battle in which the CPU leads with the first two of its team. */
function begin({ team = TEAM, opponentTeam = TEAM, order = [0, 1, 2, 3], difficulty = 'hard', pool } = {}) {
  const started = startMatch({ team, opponentTeam, difficulty, style: 'doubles', pool });
  return playTurn({ battleId: started.battleId, action: { type: 'select', order, ms: 1000 } }, () => 0);
}
const pair = (match, actions, random = () => 0) => act(match, { type: 'pair', actions }, random);
const move = (id, target, extra) => ({ type: 'move', move: id, target, ...extra });
const foe = (position) => ({ side: 'opponent', position });
const ally = (position) => ({ side: 'player', position });
const error = (run) => { try { run(); } catch (failure) { return failure; } return null; };

/** Any allowed action for everyone who needs one. */
function anything({ options }, random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const taken = new Set();
  let changed = false;
  return options.slots.map((slot) => {
    if (!slot) return null;
    const switches = slot.switches.filter((index) => !taken.has(index));
    if (options.type === 'switch' || (switches.length > 0 && random() < 0.1)) {
      if (switches.length === 0) return null;
      const index = pick(switches);
      taken.add(index);
      return { type: 'switch', index };
    }
    const chosen = pick(slot.moves.filter(({ disabled }) => !disabled));
    const mega = slot.canMega && !changed;
    changed ||= mega;
    return move(chosen.id, chosen.aimed ? pick(chosen.places) : undefined, { mega });
  });
}

describe('rules', () => {
  test('four of four to six Pokémon take part, and two stand on each side', () => {
    expect(STYLES.doubles).toEqual({ places: 2, picks: 4, min: 4 });
    expect(checkTeam(TEAM.slice(0, 3), 'champions', 'doubles').errors).toBeTruthy();
    expect(checkTeam(TEAM.slice(0, 4), 'champions', 'doubles').errors).toBeFalsy();
    const started = startMatch({ team: TEAM, opponentTeam: TEAM, style: 'doubles' });
    expect(started).toMatchObject({ style: 'doubles', options: { type: 'select', count: 4 } });
    const match = begin({ order: [4, 0, 2, 5] });
    expect(match.view.player.actives).toEqual([4, 0]);
    expect(match.options.slots.map(({ switches }) => switches)).toEqual([[2, 5], [2, 5]]);
  });

  test('nothing the opponent has not shown is in the answer', () => {
    const { view } = begin();
    expect(view.opponent.team.filter(({ seen }) => seen)).toHaveLength(2);
    for (const pokemon of view.opponent.team) expect(pokemon).toMatchObject({ item: null, moves: [] });
  });
});

describe('orders', () => {
  test('a move for one target says who can be hit, a wide one hits both foes and the ally', () => {
    const { options, view } = begin();
    const [garchomp] = options.slots;
    const lead = (position) => view.opponent.team[view.opponent.actives[position]];
    const find = (id) => garchomp.moves.find((entry) => entry.id === id);
    expect(find('dragonclaw')).toMatchObject({ aimed: true });
    expect(find('dragonclaw').places.map(({ side, position }) => [side, position])).toEqual([['opponent', 0], ['opponent', 1], ['player', 1]]);
    expect(find('earthquake')).toMatchObject({ aimed: false });
    expect(find('earthquake').places.map(({ side, position, effectiveness }) => [side, position, effectiveness])).toEqual([
      ['opponent', 0, lead(0).types.includes('flying') ? 0 : expect.any(Number)], ['opponent', 1, lead(1).types.includes('flying') ? 0 : expect.any(Number)], ['player', 1, 0],
    ]);
    expect(find('protect').places).toEqual([]);
  });

  test('a move lands on the chosen target', () => {
    const passive = [member('snorlax', 'thickfat', 'leftovers', ['curse']), member('milotic', 'marvelscale', 'sitrusberry', ['recover']), member('gengar', 'cursedbody', null, ['hypnosis']), member('lucario', 'innerfocus', null, ['swordsdance'])];
    for (const position of [0, 1]) {
      const { events } = pair(begin({ opponentTeam: passive }), [move('dragonclaw', foe(position)), move('roost')]);
      const used = events.findIndex(({ type, side, position: from }) => type === 'move' && side === 'player' && from === 0);
      expect(events[used].targets).toEqual([foe(position)]);
      expect(events.slice(used).find(({ type }) => type === 'damage')).toMatchObject(foe(position));
    }
  });

  test('the ally can be the target', () => {
    const { events } = pair(begin(), [move('dragonclaw', ally(1)), move('roost')]);
    expect(events.some(({ type, side, position }) => type === 'damage' && side === 'player' && position === 1)).toBe(true);
  });

  test('a missing target, two Mega Evolutions and one Pokémon for two places are turned down', () => {
    const megas = [TEAM[1], member('gengar', 'cursedbody', 'gengarite', ['shadowball', 'sludgebomb', 'protect', 'hypnosis']), TEAM[0], TEAM[2]];
    const match = begin({ team: megas });
    expect(match.options.slots.map(({ canMega }) => canMega)).toEqual([true, true]);
    expect(error(() => pair(match, [move('protect'), move('shadowball')]))).toMatchObject({ statusCode: 400 });
    expect(error(() => pair(match, [move('protect', undefined, { mega: true }), move('protect', undefined, { mega: true })]))).toMatchObject({ statusCode: 400 });
    expect(error(() => pair(match, [{ type: 'switch', index: 2 }, { type: 'switch', index: 2 }]))).toMatchObject({ statusCode: 400 });
    expect(pair(match, [move('protect', undefined, { mega: true }), move('protect')]).view.player.megaUsed).toBe(true);
  });

  test('a turn that runs out of time still moves both', () => {
    const next = act(begin(), { type: 'timeout', ms: 60_000 });
    expect(next.revision).toBeGreaterThan(1);
    expect(next.clock.idle).toBe(1);
  });
});

test.each([['champions', 'hard', 3], ['champions', 'easy', 4], ['all', 'normal', 5]])('a match of %s against %s is played to its end', (pool, difficulty, seed) => {
  const random = seededRandom(seed);
  let match = begin({ team: createRandomTeam(random, 0.2, pool, 'doubles'), opponentTeam: undefined, difficulty, pool });
  for (let turn = 0; turn < 120 && !match.result; turn += 1) {
    expect(match.view.player.actives).toHaveLength(2);
    match = pair(match, anything(match, random), random);
    for (const { text } of match.events) expect(text).not.toMatch(/[A-Za-z]{4,}|undefined|null/);
  }
  expect(match.result).toBeTruthy();
});

test('every set for double battles is allowed', () => {
  for (const [species, { items, ...set }] of Object.entries(doubles.sets).filter(([id]) => data.species[id])) {
    const others = TEAM.filter((entry) => data.species[entry.species].num !== data.species[species].num).slice(0, 3).map((entry) => ({ ...entry, item: null }));
    expect([species, checkTeam([{ species, item: items[0] ?? null, ...set }, ...others], 'champions', 'doubles').errors ?? null]).toEqual([species, null]);
  }
});
