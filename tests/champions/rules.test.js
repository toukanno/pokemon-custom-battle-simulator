const { Battle } = require('@pkmn/sim');
const { dex, format } = require('../../src/champions/dex');
const { checkTeam, createRandomTeam, toSimulatorTeam } = require('../../src/champions/team');
const { effectivenessOf, isBlocked } = require('../../src/champions/matchup');
const data = require('../../src/champions/data.json');
const { RANKING, commonSet } = require('../../src/champions/usage');
const { TEAM, member, seededRandom } = require('./helpers');

const change = (index, patch) => TEAM.map((entry, i) => (i === index ? { ...entry, ...patch } : entry));

function battle(p1, p2 = TEAM, seed = '1,2,3,4') {
  const game = new Battle({
    formatid: format.id, format, seed,
    p1: { name: 'player', team: toSimulatorTeam(checkTeam(p1).team) },
    p2: { name: 'opponent', team: toSimulatorTeam(checkTeam(p2).team) },
  }, dex);
  game.choose('p1', 'team 123');
  game.choose('p2', 'team 123');
  return game;
}

describe('stats and PP', () => {
  test('a stat point adds exactly one at level 50, with fixed individual values', () => {
    const [garchomp] = battle(TEAM).p1.pokemon;
    // Base 108/130/95/80/85/102, jolly, 2 HP, 32 Attack and 32 Speed points
    expect(garchomp.maxhp).toBe(108 + 2 + 75);
    expect(garchomp.storedStats).toEqual({
      atk: 130 + 32 + 20, def: 95 + 20, spa: Math.floor((80 + 20) * 0.9), spd: 85 + 20, spe: Math.floor((102 + 32 + 20) * 1.1),
    });
  });

  test.each([['closecombat', 8], ['earthquake', 12], ['flamethrower', 16], ['swordsdance', 20], ['quickattack', 20], ['protect', 8]])(
    '%s has %i PP', (id, pp) => {
      expect(data.moves[id].pp).toBe(pp);
    }
  );

  test('the PP shown in the editor is the PP used in battle', () => {
    for (const { moveSlots } of battle(TEAM).p1.pokemon) {
      for (const slot of moveSlots) expect(slot.maxpp).toBe(data.moves[slot.id].pp);
    }
  });
});

describe('status conditions', () => {
  // Counts how many of its first actions a Pokémon loses to a status.
  function lostActions(status, runs) {
    const counts = {};
    for (let i = 0; i < runs; i += 1) {
      const game = battle([TEAM[2], TEAM[1], TEAM[0]], [TEAM[5], TEAM[1], TEAM[0]], `${i},${i * 7},${i * 13},5`);
      game.p1.active[0].setStatus(status);
      let lost = 0;
      for (; lost < 6; lost += 1) {
        const from = game.log.length;
        game.choose('p1', 'move curse');
        game.choose('p2', 'move protect');
        if (!game.log.slice(from).some((line) => line.startsWith('|cant|p1a'))) break;
      }
      counts[lost] = (counts[lost] ?? 0) + 1;
    }
    return counts;
  }

  test('paralysis stops one action in eight', () => {
    let stopped = 0;
    for (let i = 0; i < 1200; i += 1) {
      const [snorlax] = battle([TEAM[2], TEAM[1], TEAM[0]], TEAM, `${i},3,${i * 11},9`).p1.active;
      snorlax.setStatus('par');
      if (!snorlax.battle.runEvent('BeforeMove', snorlax, null, dex.getActiveMove('curse'))) stopped += 1;
    }
    expect(stopped / 1200).toBeGreaterThan(0.095);
    expect(stopped / 1200).toBeLessThan(0.155);
  });

  test('sleep lasts one or two actions, and one in three wakes after the first', () => {
    const counts = lostActions('slp', 300);
    expect(Object.keys(counts).sort()).toEqual(['1', '2']);
    expect(counts[1] / 300).toBeGreaterThan(0.24);
    expect(counts[1] / 300).toBeLessThan(0.43);
  });

  test('a frozen Pokémon always thaws by its third action', () => {
    const counts = lostActions('frz', 300);
    expect(Math.max(...Object.keys(counts).map(Number))).toBe(2);
    expect(counts[0] / 300).toBeGreaterThan(0.17);
    expect(counts[0] / 300).toBeLessThan(0.33);
  });
});

describe('Mega Evolution', () => {
  test('changes the form before moves and can only be used once in a battle', () => {
    const two = change(0, { item: 'garchompite' });
    const game = battle([two[1], two[0], two[2]]);
    expect(game.p1.activeRequest.active[0].canMegaEvo).toBeTruthy();
    game.choose('p1', 'move protect mega');
    game.choose('p2', 'move protect');
    const mega = game.log.findIndex((line) => line.startsWith('|-mega|p1a'));
    const firstMove = game.log.findIndex((line) => line.startsWith('|move|'));
    expect(mega).toBeGreaterThan(0);
    expect(mega).toBeLessThan(firstMove);
    expect(game.field.weather).toBe('sunnyday');

    game.choose('p1', 'switch 2');
    game.choose('p2', 'move protect');
    expect(game.p1.active[0].species.id).toBe('garchomp');
    expect(game.p1.activeRequest.active[0].canMegaEvo).toBeFalsy();
  });

  test('the new Speed decides the order in the same turn', () => {
    // Beedrill is slower than Garchomp until it Mega Evolves (75 -> 145).
    const beedrill = member('beedrill', 'swarm', 'beedrillite', ['poisonjab', 'protect']);
    const game = battle([beedrill, TEAM[1], TEAM[2]], [{ ...TEAM[0], points: {}, nature: 'hardy' }, TEAM[2], TEAM[5]]);
    game.choose('p1', 'move poisonjab mega');
    game.choose('p2', 'move swordsdance');
    expect(game.log.filter((line) => line.startsWith('|move|'))[0]).toContain('p1a');
  });
});

describe('team rules', () => {
  test('accepts 3 to 6 Pokémon', () => {
    expect(checkTeam(TEAM).errors).toBeUndefined();
    expect(checkTeam(TEAM.slice(0, 3)).errors).toBeUndefined();
    expect(checkTeam(TEAM.slice(0, 2)).errors).toHaveLength(1);
    expect(checkTeam([...TEAM, member('gyarados', 'intimidate', null, ['waterfall'])]).errors).toHaveLength(1);
  });

  test.each([
    ['the same item twice', change(1, { item: 'lifeorb' })],
    ['the same Pokémon twice', change(1, { ...TEAM[0], item: null })],
    ['two forms of one Pokémon', [TEAM[0], member('rotomwash', 'levitate', null, ['thunderbolt']), member('rotomheat', 'levitate', null, ['thunderbolt'])]],
    ['more than 32 points in a stat', change(0, { points: { atk: 33 } })],
    ['more than 66 points in total', change(0, { points: { atk: 32, spe: 32, hp: 3 } })],
    ['a fraction of a point', change(0, { points: { atk: 1.5 } })],
    ['an ability it cannot have', change(0, { ability: 'levitate' })],
    ['a move it cannot learn', change(0, { moves: ['recover'] })],
    ['the same move twice', change(0, { moves: ['earthquake', 'earthquake'] })],
    ['no moves', change(0, { moves: [] })],
    ['an unknown nature', change(0, { nature: 'constructor' })],
    ['an item outside the regulation', change(0, { item: 'eviolite' })],
    ['a Pokémon outside the regulation', change(0, { species: 'mewtwo' })],
    ['a property name as a Pokémon', change(0, { species: 'constructor' })],
    ['something that is not a Pokémon', [null, 1, 'garchomp']],
  ])('rejects %s', (_, team) => {
    expect(checkTeam(team).errors.length).toBeGreaterThan(0);
  });

  test('random teams are always legal and can use Mega Evolution', () => {
    const random = seededRandom(7);
    for (let i = 0; i < 100; i += 1) {
      const team = createRandomTeam(random);
      expect(checkTeam(team).errors).toBeUndefined();
      expect(team).toHaveLength(6);
      expect(team.filter(({ item }) => data.items[item].mega)).toHaveLength(1);
    }
  });
});

describe('data', () => {
  test('every default set is legal', () => {
    for (const [species, { set: { items, ...set } }] of Object.entries(data.species)) {
      const others = TEAM.filter((entry) => data.species[entry.species].num !== data.species[species].num && entry.item !== items[0]).slice(0, 2);
      expect([species, checkTeam([{ species, item: items[0], ...set }, ...others]).errors]).toEqual([species, undefined]);
      for (const [stone, megaSet] of Object.entries(data.species[species].megaSets ?? {})) {
        expect([stone, checkTeam([{ species, item: stone, ...megaSet }, ...others.map((entry) => ({ ...entry, item: null }))]).errors]).toEqual([stone, undefined]);
      }
    }
  });

  test('has a Japanese name for everything and only refers to entries that exist', () => {
    const japanese = /[ぁ-んァ-ヶ一-龠]/;
    for (const table of [data.species, data.megas, data.moves, data.items]) {
      for (const [id, { ja }] of Object.entries(table)) expect([id, japanese.test(ja)]).toEqual([id, true]);
    }
    for (const { moves, abilities } of Object.values(data.species)) {
      expect(moves.every((id) => data.moves[id])).toBe(true);
      expect(abilities.every((id) => data.abilities[id])).toBe(true);
    }
    for (const { mega } of Object.values(data.items)) {
      for (const [from, to] of Object.entries(mega ?? {})) expect([Boolean(data.species[from]), Boolean(data.megas[to])]).toEqual([true, true]);
    }
  });
});

test('type matchups are told apart down to 4x and a quarter', () => {
  const matchup = (move, types) => effectivenessOf(move, { species: 'garchomp', ability: 'roughskin' }, { types }, { weather: null, fields: [] });
  expect(matchup('icebeam', ['dragon', 'ground'])).toBe(4);
  expect(matchup('flamethrower', ['grass'])).toBe(2);
  expect(matchup('earthquake', ['normal'])).toBe(1);
  expect(matchup('flamethrower', ['water'])).toBe(0.5);
  expect(matchup('flamethrower', ['water', 'dragon'])).toBe(0.25);
  expect(matchup('earthquake', ['fire', 'flying'])).toBe(0);
  expect(matchup('freezedry', ['water'])).toBe(2);
  expect(matchup('swordsdance', ['normal'])).toBeNull();
});

test('a matchup counts only abilities and items that were seen', () => {
  const calm = { weather: null, fields: [] };
  const me = { species: 'garchomp', ability: 'roughskin', item: null, types: ['dragon', 'ground'] };
  expect(isBlocked('earthquake', me, { ability: null, item: null }, calm)).toBe(false);
  expect(isBlocked('earthquake', me, { ability: 'levitate', item: null }, calm)).toBe(true);
  expect(isBlocked('earthquake', { ...me, ability: 'moldbreaker' }, { ability: 'levitate', item: null }, calm)).toBe(false);
  expect(isBlocked('earthquake', me, { ability: 'levitate', item: null }, { ...calm, fields: [{ id: 'gravity' }] })).toBe(false);
  expect(isBlocked('earthquake', me, { ability: 'levitate', item: null, effects: [{ id: 'ingrain' }] }, calm)).toBe(false);
  expect(isBlocked('earthquake', me, { ability: null, item: 'airballoon' }, calm)).toBe(true);
  expect(isBlocked('flamethrower', me, { ability: 'levitate', item: null }, calm)).toBe(false);
});

const PIVOTS = ['uturn', 'voltswitch', 'flipturn']; // used to leave, not for their damage

test('default sets fit the Pokémon', () => {
  for (const [id, { set, types, moves }] of Object.entries(data.species)) {
    const attacks = set.moves.map((move) => data.moves[move]).filter(({ category }) => category !== 'status');
    if (id !== 'ditto') expect([id, attacks.length >= 1]).toEqual([id, true]);
    // The nature never lowers what the set attacks with.
    const { minus } = dex.natures.get(set.nature);
    if (!commonSet(id)) expect([id, attacks.some(({ category }, index) => !PIVOTS.includes(set.moves[index]) && category === { atk: 'physical', spa: 'special' }[minus])]).toEqual([id, false]);
    if (types.includes('ghost')) expect(set.moves).not.toContain('curse');
    expect(set.moves).toHaveLength(Math.min(4, moves.length));
  }
  expect(data.species.azumarill.set).toMatchObject({ ability: 'hugepower', points: { atk: 32 } });
  expect(data.species.aegislash.set.moves).toContain('kingsshield');
  expect(data.species.pidgeot.megaSets.pidgeotite.points.spa).toBe(32);
  // What ranked matches are built around.
  expect(data.species.kingambit.set).toMatchObject({ ability: 'supremeoverlord', moves: expect.arrayContaining(['suckerpunch']) });
  expect(data.species.gliscor.set).toMatchObject({ ability: 'poisonheal', items: ['toxicorb'] });
  expect(data.species.skarmory.set).toMatchObject({ nature: 'impish', points: { hp: 32, def: 32 } });
  // A Choice item or an Assault Vest leaves no room for status moves.
  for (const [id, { set }] of Object.entries(data.species)) {
    if (!['choiceband', 'choicespecs', 'choicescarf', 'assaultvest'].includes(set.items[0]) || ['ditto', 'gholdengo'].includes(id)) continue;
    expect([id, set.moves.filter((move) => data.moves[move].category === 'status')]).toEqual([id, []]);
  }
});

test('the more a random team follows the ranking, the more of the top it has', () => {
  const top = new Set(RANKING.slice(0, 30).map(({ species }) => species));
  const random = seededRandom(7);
  const share = (likeness) => {
    const teams = Array.from({ length: 60 }, () => createRandomTeam(random, likeness));
    for (const team of teams) {
      expect(checkTeam(team).errors).toBeUndefined();
      expect(team.filter(({ item }) => data.items[item].mega)).toHaveLength(1);
    }
    return teams.flat().filter(({ species }) => top.has(species)).length / teams.length;
  };
  const [any, usual, strong] = [0, 1, 1.5].map(share);
  expect(usual).toBeGreaterThan(any + 0.8);
  expect(strong).toBeGreaterThan(usual + 0.5);
});

test('the matchup shown follows abilities, forms, the weather and Gravity', () => {
  const calm = { weather: null, fields: [] };
  const plain = { species: 'pelipper', ability: 'keeneye', item: null, types: ['water', 'flying'] };
  const blastoise = { species: 'blastoise', ability: 'torrent', item: null, types: ['water'] };
  const electric = { ...calm, fields: [{ id: 'electricterrain' }] };
  expect(effectivenessOf('hypervoice', { species: 'sylveon', ability: 'pixilate' }, { types: ['ghost', 'dragon'] }, calm)).toBe(2);
  expect(effectivenessOf('bodyslam', { species: 'kangaskhan', ability: 'scrappy' }, { types: ['ghost'] }, calm)).toBe(1);
  expect(effectivenessOf('earthquake', plain, { types: ['water', 'flying'] }, calm)).toBe(0);
  expect(effectivenessOf('earthquake', plain, { types: ['fire', 'flying'] }, { ...calm, fields: [{ id: 'gravity' }] })).toBe(2);
  expect(effectivenessOf('weatherball', plain, { types: ['rock'] }, calm)).toBe(0.5);
  expect(effectivenessOf('weatherball', { ...plain, ability: 'pixilate' }, { types: ['dragon'] }, calm)).toBe(1);
  expect(effectivenessOf('weatherball', plain, { types: ['rock'] }, { ...calm, weather: { id: 'raindance' } })).toBe(2);
  expect(effectivenessOf('ragingbull', { species: 'taurospaldeablaze', ability: 'intimidate' }, { types: ['steel'] }, calm)).toBe(2);
  expect(effectivenessOf('terrainpulse', blastoise, { types: ['ground'] }, electric)).toBe(0);
  expect(effectivenessOf('terrainpulse', { ...blastoise, item: 'airballoon' }, { types: ['ground'] }, electric)).toBe(1);
  expect(effectivenessOf('earthquake', plain, { types: ['fire', 'flying'], effects: [{ id: 'smackdown' }] }, calm)).toBe(2);
});

test('the Fire boost of Flash Fire outlasts Mega Evolution, and every Mega has the ability that is shown', () => {
  const heatran = member('heatran', 'flashfire', 'heatranite', ['protect', 'flamethrower', 'earthpower']);
  const milotic = member('milotic', 'marvelscale', null, ['protect', 'surf']);
  const charizard = member('charizard', 'blaze', null, ['flamethrower', 'roost']);
  const damage = (lit) => {
    const game = battle([heatran, ...TEAM.slice(2)], [charizard, milotic, TEAM[2]]);
    game.choose('p1', 'move earthpower');
    game.choose('p2', lit ? 'move flamethrower' : 'move roost');
    game.choose('p1', 'move flamethrower mega');
    game.choose('p2', 'switch 2');
    expect(game.p1.active[0].ability).toBe('watercompaction');
    return game.p2.active[0].maxhp - game.p2.active[0].hp;
  };
  // The lowest boosted roll is above the highest plain one.
  expect(damage(true)).toBeGreaterThan(damage(false) * 1.25);
  for (const [id, { ability }] of Object.entries(data.megas)) expect([id, dex.abilities.get(dex.species.get(id).abilities[0]).id]).toEqual([id, ability]);
});
