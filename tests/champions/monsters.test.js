const { startMatch, playTurn, reviewMatch, decode, encode, Table } = require('../../src/champions/match');
const { routeApi } = require('../../src/battleApi');
const { checkTeam } = require('../../src/champions/team');
const { all } = require('../../src/champions/catalog');
const { RULES } = require('../../src/champions/dex');
const { isOriginal, cleanName } = require('../../src/champions/originals');
const { ATTACKS, WORDS, TAILS, createMonsterTeam } = require('../../src/champions/monsters');
const cpu = require('../../src/champions/cpu');
const { TEAM, member, seededRandom } = require('./helpers');

const OWN = ['mysticpower', 'fiercemight'];
const sum = (stats) => stats.reduce((so, value) => so + value, 0);
const monstersOf = (team) => team.filter(({ species }) => isOriginal(species));
const start = (more) => startMatch({ team: TEAM, pool: 'all', monsters: true, ...more });

test('a team has two monsters, made up anew each time', () => {
  const random = seededRandom(3);
  const made = ['singles', 'doubles'].flatMap((style) => Array.from({ length: 120 }, () => {
    const team = createMonsterTeam(random, 1, style);
    expect(checkTeam(team, 'all', style).errors).toBeUndefined();
    expect(team).toHaveLength(6);
    // The others are an ordinary team, which has one that can Mega Evolve.
    expect(team.some(({ item }) => all.items[item]?.mega)).toBe(true);
    const monsters = monstersOf(team);
    expect(monsters).toHaveLength(2);
    expect(monsters.some(({ ability }) => OWN.includes(ability))).toBe(true);
    for (const { species, baseStats, moves, types, ability } of monsters) {
      expect([sum(baseStats) >= 1000, sum(baseStats) <= 1530, Math.max(...baseStats) <= 255]).toEqual([true, true, true]);
      expect(all.species[species].abilities).toContain(ability);
      expect(moves).toHaveLength(4);
      expect(types.every((type) => moves.some((id) => ATTACKS[type].includes(id)))).toBe(true);
    }
    return monsters;
  })).flat();
  expect(new Set(made.map(({ name }) => name)).size).toBeGreaterThan(200);
  expect(new Set(made.map(({ types }) => types.join())).size).toBeGreaterThan(100);
  expect(new Set(made.map(({ species }) => species)).size).toBe(9);
  expect(Math.max(...made.map(({ baseStats }) => sum(baseStats))) - Math.min(...made.map(({ baseStats }) => sum(baseStats)))).toBeGreaterThan(450);
});

test('its words and moves are what they are meant to be', () => {
  for (const words of Object.values(WORDS)) for (const word of words) for (const tail of TAILS) expect(cleanName(word + tail)).toBe(word + tail);
  for (const [type, ids] of Object.entries(ATTACKS)) {
    ids.forEach((id, index) => {
      const move = RULES.all.dex.moves.get(id);
      expect([id, move.type.toLowerCase(), move.category, move.target === 'allAdjacent', Boolean(move.ignoreAbility)]).toEqual([id, type, ['Physical', 'Special'][index], false, false]);
    });
  }
});

test('the selection shows looks, types and base stats, but no abilities', () => {
  const started = start();
  expect(started.monsters).toBe(true);
  const shown = started.view.opponent.team.filter(({ own }) => own);
  expect(shown).toHaveLength(2);
  for (const foe of shown) {
    expect(foe).toMatchObject({ ability: null, item: null, moves: [] });
    expect(sum(foe.own.baseStats)).toBeGreaterThanOrEqual(1000);
    expect(Object.keys(foe.own).sort()).toEqual(['baseStats', 'name', 'species', 'types']);
  }
});

test('the CPU always brings both, however well it plays', () => {
  const random = seededRandom(8);
  for (const style of ['singles', 'doubles']) {
    for (const difficulty of ['easy', 'normal', 'hard']) {
      for (let i = 0; i < 4; i += 1) {
        const order = style === 'doubles' ? [0, 1, 2, 3] : [0, 1, 2];
        const { battleId } = playTurn({ battleId: start({ difficulty, style }).battleId, action: { type: 'select', order, ms: 1000 } }, random);
        const { pokemon } = new Table(decode(battleId)).side('p2');
        expect([pokemon.length, pokemon.filter(({ set }) => set.own).length]).toEqual([order.length, 2]);
      }
    }
  }
});

test('the switch stays with the match, and changes nothing when it is off', () => {
  const next = playTurn({ battleId: start().battleId, action: { type: 'select', order: [0, 1, 2], ms: 1000 } });
  expect([next.monsters, decode(next.battleId).monsters, reviewMatch({ battleId: next.battleId, step: 1 }).monsters]).toEqual([true, true, true]);
  const plain = start({ monsters: false });
  expect(plain).not.toHaveProperty('monsters');
  expect(decode(plain.battleId)).not.toHaveProperty('monsters');
  // Without it originals can stay behind.
  const strong = (id, item) => ({ ...member(id, 'fiercemight', item, ['bodyslam']), baseStats: [20, 20, 20, 20, 20, 20] });
  const weak = [strong('kagariko'), strong('ikazuno'), ...TEAM.slice(0, 4)];
  const pick = (monsters) => cpu.choose(new Table(decode(start({ opponentTeam: weak, monsters, difficulty: 'hard' }).battleId)), 'hard', seededRandom(1));
  expect([/1.*2|2.*1/.test(pick(true)), /[12]/.test(pick(false))]).toEqual([true, false]);
});

test('what can not be is turned down', () => {
  const answer = (path, body) => routeApi('POST', `/api/champions/${path}`, { team: TEAM, pool: 'all', monsters: true, ...body });
  for (const path of ['start', 'random-team']) {
    expect(answer(path, {}).statusCode).toBe(200);
    expect(answer(path, { pool: 'champions' })).toMatchObject({ statusCode: 400, payload: { error: 'バケモノ解禁戦は「全ポケモン」でだけ遊べます。' } });
    expect(answer(path, { without: ['original', 'originallegend'] })).toMatchObject({ statusCode: 400, payload: { error: 'バケモノ解禁戦では、オリジナルを「なし」にできません。' } });
    for (const without of [['original'], ['originallegend', 'mythical']]) expect(answer(path, { without }).statusCode).toBe(200);
    for (const monsters of ['yes', 1, null, {}]) expect(answer(path, { monsters }).statusCode).toBe(400);
  }
  expect(monstersOf(answer('random-team', {}).payload.team)).toHaveLength(2);
  const token = decode(start().battleId);
  for (const wrong of [{ monsters: 'yes' }, { monsters: false }, { pool: 'champions' }]) expect(decode(encode({ ...token, ...wrong }))).toBeNull();
});
