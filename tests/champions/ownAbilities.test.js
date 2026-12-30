const { Table } = require('../../src/champions/match');
const { checkTeam, createRandomTeam } = require('../../src/champions/team');
const { all, data } = require('../../src/champions/catalog');
const { estimate } = require('../../src/champions/estimate');
const { damageHint } = require('../../src/champions/hint');
const cpu = require('../../src/champions/cpu');
const cpuDoubles = require('../../src/champions/cpuDoubles');
const { member, seededRandom } = require('./helpers');

const [BOTH, POWER, GUARD] = ['mysticpower', 'fiercemight', 'wonderguard'];
const own = (more) => ({
  species: 'kagariko', name: 'モノ', types: ['water'], baseStats: [150, 60, 60, 60, 60, 60], ability: BOTH, item: null, nature: 'serious', points: {}, moves: ['bodyslam', 'swift', 'bodypress', 'recover'], ...more,
});
const REST = [member('snorlax', 'thickfat', null, ['bodyslam']), member('slowbro', 'regenerator', null, ['slackoff'])];

/** A battle with both leads out, and a way to play a turn of it. */
function battle(mine, foe, { style, difficulty = 'hard', rest = REST } = {}) {
  const sides = [[mine, ...rest], [foe, ...rest]].map((team) => {
    const { errors, team: checked } = checkTeam(team, 'all', style);
    if (errors) throw new Error(errors.join());
    return checked;
  });
  const table = new Table({ seed: [1, 2, 3, 4], difficulty, player: sides[0], opponent: sides[1], turns: [], pool: 'all', ...(style && { style }) });
  const play = (one, two) => {
    const from = table.logs.p1.events.length;
    if (!table.battle.choose('p1', one)) throw new Error(table.side('p1').choice.error);
    if (!table.battle.choose('p2', two)) throw new Error(table.side('p2').choice.error);
    table.readLog();
    return table.logs.p1.events.slice(from).map(({ text }) => text);
  };
  play('team 123', 'team 123');
  return { table, play, me: () => table.side('p1').active[0], foe: () => table.side('p2').active[0] };
}
const foeWith = (id, ability, moves, more) => ({ ...member(id, ability, null, moves), ...more });

test('only originals can have the three', () => {
  for (const id of [BOTH, POWER, GUARD]) {
    expect(checkTeam([own({ ability: id }), ...REST], 'all').errors).toBeUndefined();
    const others = Object.entries(all.species).filter(([, { kind, abilities }]) => kind !== 'original' && abilities.includes(id)).map(([species]) => species);
    expect([id, others]).toEqual([id, id === GUARD ? ['shedinja'] : []]);
    expect(all.abilityNotes[id]).toMatch(/。$/);
    expect(data.abilities[id]).toBeUndefined();
  }
  expect([all.abilities[BOTH], all.abilities[POWER]]).toEqual(['ふしぎなちから', 'きしんのちから']);
  // The CPU's teams stay as they are.
  const random = seededRandom(5);
  const teams = Array.from({ length: 60 }, () => createRandomTeam(random, 1, 'all')).flat();
  expect(teams.filter(({ ability }) => [BOTH, POWER].includes(ability))).toEqual([]);
});

test('attack and special attack are four times as high, and nothing else', () => {
  const damage = (ability, move, more) => {
    const { table, me, foe } = battle(own({ ability, baseStats: [150, 200, 60, 200, 60, 60], ...more }), foeWith('blissey', 'naturalcure', ['softboiled']));
    foe().baseMaxhp = 99999;
    foe().maxhp = 99999;
    foe().hp = 99999;
    table.battle.randomizer = (value) => value;
    return table.battle.actions.getDamage(me(), foe(), table.battle.dex.getActiveMove(move), true);
  };
  for (const [move, times] of [['bodyslam', 4], ['swift', 4], ['bodypress', 4], ['seismictoss', 1]]) {
    for (const ability of [BOTH, POWER]) {
      const [plain, strong] = [damage('illuminate', move), damage(ability, move)];
      expect([move, Math.abs(strong / plain - times) < 0.2]).toEqual([move, true]);
    }
  }
  // So the preview of the damage says.
  const { table, me, foe } = battle(own({ baseStats: [150, 60, 200, 60, 60, 60] }), foeWith('blissey', 'naturalcure', ['softboiled']));
  const guess = (ability, move) => {
    me().ability = ability;
    const known = cpu.own(me(), table.logs.p1.state.player.team[0], false);
    return estimate(move, known, cpu.own(foe(), table.logs.p2.state.player.team[0], false), table.logs.p1.state);
  };
  for (const [move, times] of [['bodyslam', 4], ['swift', 4], ['bodypress', 4]]) expect(guess(BOTH, move) / guess('illuminate', move)).toBeCloseTo(times, 0);
  me().ability = BOTH;
  const [least, most] = damageHint('bodyslam', me(), table.logs.p1.state.player.team[0], table.logs.p1.state.opponent.team[0], table.logs.p1.state);
  me().ability = 'illuminate';
  const [low] = damageHint('bodyslam', me(), table.logs.p1.state.player.team[0], table.logs.p1.state.opponent.team[0], table.logs.p1.state);
  expect([least < most, Math.round(least / low)]).toEqual([true, 4]);
});

test('only super effective moves get through, as with ふしぎなまもり', () => {
  for (const [ability, ja] of [[BOTH, 'ふしぎなちから'], [GUARD, 'ふしぎなまもり']]) {
    const { play, me } = battle(own({ ability }), foeWith('raichu', 'lightningrod', ['bodyslam', 'surf', 'thunderbolt', 'nuzzle']));
    const full = me().maxhp;
    const texts = play('move recover', 'move bodyslam');
    expect(texts).toContain(`モノの${ja}！`);
    expect(texts.join()).toMatch(/モノには効かない/);
    play('move recover', 'move surf');
    expect(me().hp).toBe(full);
    play('move swift', 'move thunderbolt');
    expect(me().hp).toBeLessThan(full);
  }
  // The one that only makes it stronger protects from nothing.
  const { play, me } = battle(own({ ability: POWER, moves: ['swift'] }), foeWith('raichu', 'lightningrod', ['quickattack']));
  play('move swift', 'move quickattack');
  expect(me().hp).toBeLessThan(me().maxhp);
});

test('status and weather still hurt, and abilities that ignore others get past it', () => {
  const toxic = battle(own(), foeWith('toxapex', 'regenerator', ['toxic', 'haze']));
  toxic.table.battle.randomChance = () => true;
  toxic.play('move bodypress', 'move toxic');
  expect([toxic.me().status, toxic.me().hp < toxic.me().maxhp]).toEqual(['tox', true]);
  const sand = battle(own(), foeWith('tyranitar', 'sandstream', ['stealthrock']));
  sand.play('move bodypress', 'move stealthrock');
  expect(sand.me().hp).toBeLessThan(sand.me().maxhp);
  for (const ability of [BOTH, GUARD]) {
    const { play, me } = battle(own({ ability, moves: ['swift'] }), foeWith('haxorus', 'moldbreaker', ['dragonclaw']));
    play('move swift', 'move dragonclaw');
    expect(me().hp).toBeLessThan(me().maxhp);
  }
});

test('nobody else gets one, whatever they try', () => {
  for (const ability of [BOTH, POWER]) {
    for (const move of ['skillswap', 'roleplay', 'doodle']) {
      const { play, me, foe } = battle(own({ ability }), foeWith('smeargle', 'owntempo', ['spore']));
      foe().moveSlots[0] = { ...foe().moveSlots[0], id: move, move };
      foe().baseMoveSlots = foe().moveSlots;
      play('move recover', `move ${move}`);
      expect([move, me().ability, foe().ability]).toEqual([move, ability, 'owntempo']);
    }
    const trace = battle(own({ ability }), foeWith('gardevoir', 'trace', ['calmmind']));
    expect(trace.foe().ability).toBe('trace');

    const ditto = battle(own({ ability }), foeWith('ditto', 'imposter', ['transform']));
    expect([ditto.foe().species.id, ditto.foe().ability]).toEqual(['kagariko', 'imposter']);
    expect(ditto.table.logs.p1.state.opponent.team[0]).toMatchObject({ transformed: true });
    expect(ditto.table.logs.p1.state.opponent.team[0].ability).not.toBe(ability);
    // It can't be passed on with なかまづくり, but it can be taken away.
    const given = battle(own({ ability, moves: ['entrainment'] }), foeWith('sableye', 'keeneye', ['recover']));
    given.play('move entrainment', 'move recover');
    expect(given.foe().ability).toBe('keeneye');
  }
  const gas = battle(own(), foeWith('weezinggalar', 'neutralizinggas', ['sludgebomb']));
  gas.play('move swift', 'move sludgebomb');
  expect(gas.me().hp).toBeLessThan(gas.me().maxhp);
});

test('the CPU stops using moves that do nothing to it', () => {
  const bench = [member('snorlax', 'thickfat', null, ['bodyslam', 'crunch', 'yawn']), member('rotomheat', 'levitate', null, ['thunderbolt', 'overheat']), member('magnezone', 'sturdy', null, ['flashcannon', 'bodypress'])];
  const lead = member('garchomp', 'roughskin', null, ['dragonclaw', 'ironhead', 'swordsdance']);
  const wall = own({ baseStats: [255, 20, 255, 20, 255, 20], moves: ['recover'] });
  for (const style of ['singles', 'doubles']) {
    const { choose } = style === 'doubles' ? cpuDoubles : cpu;
    for (const [difficulty, seed] of [1, 2, 3, 4].flatMap((value) => ['easy', 'normal', 'hard'].map((entry) => [entry, value]))) {
      const team = (first) => checkTeam([first, ...bench], 'all', style).team;
      const table = new Table({ seed: [seed, 6, 7, 8], difficulty, player: team(wall), opponent: team(lead), turns: [], pool: 'all', ...(style === 'doubles' && { style }) });
      const random = seededRandom(seed);
      const helpless = [];
      for (let turn = 0; turn < 12 && !table.battle.ended; turn++) {
        for (const side of ['p1', 'p2'].filter((entry) => table.request(entry))) {
          const choice = turn === 0 ? `team 123${style === 'doubles' ? '4' : ''}` : side === 'p1' && style === 'singles' ? 'default' : choose(table, difficulty, random, side);
          const { state } = table.logs.p2;
          const [wallAt] = [state.opponent.active].flat();
          if (side === 'p2' && turn > 0 && wallAt === 0 && state.opponent.team[0].ability === BOTH) {
            choice.split(', ').forEach((part, place) => {
              const [, move, target] = /^move (\w+)(?: \+?(\d))?/.exec(part) ?? [];
              const id = /^\d$/.test(move) ? table.request('p2').active[place].moves[move - 1].id : move;
              const alone = table.side('p1').active.filter((entry) => entry && !entry.fainted).length === 1;
              if (move && (alone || style === 'singles' || target === '1') && all.moves[id].category !== 'status' && id !== 'thunderbolt') helpless.push(part);
            });
          }
          if (!table.battle.choose(side, choice)) table.battle.choose(side, 'default');
        }
        table.readLog();
      }
      // In doubles two of them can be all it has left.
      expect([style, difficulty, seed, helpless.length <= (style === 'doubles' ? 2 : 0)]).toEqual([style, difficulty, seed, true]);
    }
  }
});
