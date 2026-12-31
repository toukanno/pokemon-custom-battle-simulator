const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { routeApi } = require('../../src/battleApi');
const { decode } = require('../../src/champions/match');
const { checkTeam } = require('../../src/champions/team');
const { all } = require('../../src/champions/catalog');
const { isOriginal } = require('../../src/champions/originals');
const { GOAL, STAGES, createHunter, createPrey, meetPrey, startHunt } = require('../../src/champions/hunt');
const { seededRandom } = require('./helpers');

const sum = (stats) => stats.reduce((so, value) => so + value, 0);
const ORIGINALS = Object.keys(all.species).filter(isOriginal);

test('a run begins with next to nothing and two borrowed Pokémon', () => {
  const random = seededRandom(4);
  for (const species of ORIGINALS) {
    const { team } = startHunt({ species }, random);
    expect(checkTeam(team, 'all').errors).toBeUndefined();
    expect([team.length, team.filter((member) => isOriginal(member.species)).length]).toEqual([3, 1]);
    expect(team[0]).toMatchObject({ species, moves: ['tackle'], types: ['normal'] });
    expect(sum(team[0].baseStats)).toBe(180);
  }
  for (const species of ['garchomp', 'constructor', '', 7, null, undefined]) expect(routeApi('POST', '/api/champions/hunt/start', { species }).statusCode).toBe(400);
});

test('the opponents grow, and monsters come at the end', () => {
  const random = seededRandom(6);
  expect(STAGES).toHaveLength(GOAL);
  STAGES.forEach(({ upTo, monsters = 0, total }, wins) => {
    for (let i = 0; i < 25; i += 1) {
      const prey = createPrey(wins, random);
      expect(checkTeam(prey, 'all').errors).toBeUndefined();
      expect(prey).toHaveLength(3);
      const own = prey.filter(({ species }) => isOriginal(species));
      expect(own).toHaveLength(monsters);
      for (const { baseStats } of own) expect([sum(baseStats) >= total[0], sum(baseStats) <= total[1]]).toEqual([true, true]);
      if (upTo) expect(Math.max(...prey.map(({ species }) => sum(all.species[species].stats)))).toBeLessThanOrEqual(upTo);
    }
  });
});

test('the next match goes by the wins, and only by what can be', () => {
  const { team } = startHunt({ species: 'kagariko' }, seededRandom(1));
  STAGES.forEach(({ difficulty, monsters }, wins) => {
    const match = meetPrey({ team, wins });
    expect([match.difficulty, match.pool, match.style, match.monsters]).toEqual([difficulty, 'all', 'singles', monsters ? true : undefined]);
    expect(decode(match.battleId).player).toHaveLength(3);
  });
  for (const wins of [-1, GOAL, 1.5, '1', null, undefined]) expect(routeApi('POST', '/api/champions/hunt/next', { team, wins }).statusCode).toBe(400);
  for (const broken of [undefined, [], [{ ...team[0], baseStats: [256, 30, 30, 30, 30, 30] }, team[1], team[2]]]) expect(routeApi('POST', '/api/champions/hunt/next', { team: broken, wins: 0 }).statusCode).toBe(400);
});

test('one thing is taken from an opponent, in the place of another where there is no room', () => {
  const url = (file) => JSON.stringify(pathToFileURL(path.join(__dirname, '../../client/src/utils', file)).href);
  const prey = [
    { species: 'garchomp', ability: 'roughskin', moves: ['earthquake', 'dragonclaw', 'tackle'] },
    { species: 'ikazuno', name: 'バケモノ', types: ['ice'], baseStats: [200, 100, 100, 100, 255, 100], ability: 'mysticpower', moves: ['icebeam'] },
    // Its ability would do nothing for anyone else.
    { species: 'mimikyu', ability: 'disguise', moves: ['playrough'] },
  ];
  const run = (hunter) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { readFileSync } from 'node:fs';
    const { mergeData } = await import(${url('pools.js')});
    const { grown, spoils } = await import(${url('hunt.js')});
    const load = (name) => JSON.parse(readFileSync(${JSON.stringify(path.join(__dirname, '../../src/champions'))} + '/' + name));
    const data = mergeData(load('data.json'), load('data-all.json'), load('originals.json'));
    const hunter = ${JSON.stringify(hunter)};
    process.stdout.write(JSON.stringify({ grown: grown(data, hunter).baseStats, lists: ${JSON.stringify(prey)}.map((prey) => spoils(data, hunter, prey).map((entry) => ({ ...entry, after: entry.take(entry.drop[0]) }))) }));`], { maxBuffer: 2 ** 26 }));
  const young = createHunter('kagariko');
  const { grown, lists: [dragon, monster, ghost] } = run(young);
  expect(grown).toEqual([40, 40, 40, 40, 40, 40]);
  // What it knows already isn't there to take.
  expect(dragon.map(({ kind, id }) => [kind, id])).toEqual([['stat', 1], ['move', 'earthquake'], ['move', 'dragonclaw'], ['ability', 'roughskin'], ['type', 'dragon'], ['type', 'ground']]);
  expect(dragon[0].after.baseStats).toEqual([30, 30 + Math.round(130 * 0.8), 30, 30, 30, 30]);
  expect(dragon[1].after.moves).toEqual(['tackle', 'earthquake']);
  expect(dragon[4].after.types).toEqual(['normal', 'dragon']);
  // A monster counts as what it was made, not as what it usually is.
  expect(monster.map(({ kind, id }) => [kind, id])).toEqual([['stat', 4], ['move', 'icebeam'], ['ability', 'mysticpower'], ['type', 'ice']]);
  expect(monster[0].after.baseStats[4]).toBe(30 + 204);
  expect(ghost.some(({ kind }) => kind === 'ability')).toBe(false);

  const old = { ...young, moves: ['tackle', 'surf', 'spore', 'recover'], types: ['fire', 'water'], baseStats: [255, 250, 255, 255, 255, 255], ability: 'roughskin' };
  const { grown: full, lists: [last] } = run(old);
  expect(full).toEqual([255, 255, 255, 255, 255, 255]);
  expect(last.map(({ kind, id, gain, drop }) => [kind, id, gain, drop.length])).toEqual([['stat', 1, 5, 0], ['move', 'earthquake', undefined, 4], ['move', 'dragonclaw', undefined, 4], ['type', 'dragon', undefined, 2], ['type', 'ground', undefined, 2]]);
  expect([last[1].after.moves, last[3].after.types]).toEqual([['earthquake', 'surf', 'spore', 'recover'], ['dragon', 'water']]);
  // Whatever comes out can be played with.
  const others = startHunt({ species: 'kagariko' }, seededRandom(1)).team.slice(1);
  for (const { after } of [...dragon, ...monster, ...ghost, ...last]) expect(checkTeam([after, ...others], 'all').errors).toBeUndefined();
});
