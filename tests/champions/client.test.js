const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { dex } = require('../../src/champions/dex');
const { checkTeam, toSimulatorTeam } = require('../../src/champions/team');
const server = require('../../src/champions/team');
const { TEAM } = require('./helpers');

// The client is written as ES modules, which Jest doesn't load without a
// transform, so its pure functions run in a plain Node.js process instead.
function runInClient(code, input = null, file = 'champions.js') {
  const url = pathToFileURL(path.join(__dirname, '../../client/src/utils', file)).href;
  const script = `
    import { readFileSync } from 'node:fs';
    import * as client from ${JSON.stringify(url)};
    const data = JSON.parse(readFileSync(${JSON.stringify(path.join(__dirname, '../../src/champions/data.json'))}));
    const input = JSON.parse(readFileSync(0));
    const run = (client, data, input) => { ${code} };
    process.stdout.write(JSON.stringify(run(client, data, input)));`;
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { input: JSON.stringify(input) }));
}

test('the stats shown in the editor are the stats used in battle', () => {
  const natures = runInClient('return client.NATURES.map(({ id }) => id);');
  const cases = natures.flatMap((nature) => TEAM.map((member) => ({ ...member, nature })));
  const shown = runInClient('return input.map((member) => client.calculateStats(data.species[member.species].stats, member.points, member.nature));', cases);
  cases.forEach((member, index) => {
    const [set] = toSimulatorTeam([member]);
    const stats = dex.species.get(set.species).baseStats;
    const nature = dex.natures.get(set.nature);
    for (const stat of server.STATS) {
      const raw = stats[stat] + (member.points[stat] ?? 0) + (stat === 'hp' ? 75 : 20);
      const expected = nature.plus === stat ? Math.floor((raw * 110) / 100) : nature.minus === stat ? Math.floor((raw * 90) / 100) : raw;
      expect([member.species, nature.name, stat, shown[index][stat]]).toEqual([member.species, nature.name, stat, expected]);
    }
  });
});

test('the labels of the natures match what they do', () => {
  const natures = runInClient('return client.NATURES;');
  expect(new Set(natures.map(({ id }) => id)).size).toBe(natures.length);
  for (const { id, plus, minus } of natures) {
    const nature = dex.natures.get(id);
    expect([id, nature.exists, nature.plus, nature.minus]).toEqual([id, true, plus, minus]);
  }
});

test('the limits are the same on both sides', () => {
  const limits = runInClient('return { size: client.TEAM_SIZE, pick: client.PICK_SIZE, points: client.MAX_POINTS, perStat: client.MAX_POINTS_PER_STAT };');
  expect(limits).toEqual({ size: server.TEAM_SIZE, pick: server.PICK_SIZE, points: server.MAX_POINTS, perStat: server.MAX_POINTS_PER_STAT });
});

test('a team built by hand is accepted by the server', () => {
  const team = runInClient(`return input.reduce((team, id) => [...team, client.createMember(data, id, team)], []);`,
    ['garchomp', 'charizard', 'snorlax', 'gengar', 'lucario', 'milotic']);
  expect(checkTeam(team).errors).toBeUndefined();
});

test('a stored team is repaired instead of being sent as it is', () => {
  const stored = [
    { ...TEAM[0], points: { atk: 99, spe: 32, hp: 32, def: 32 }, moves: ['earthquake', 'recover', 'earthquake'], nature: 'x' },
    { ...TEAM[0] }, { ...TEAM[1], item: 'lifeorb', ability: 'levitate' }, { species: 'constructor' }, null, { species: 'snorlax' }, { ...TEAM[5], moves: [] },
  ];
  const team = runInClient('return client.cleanTeam(data, input);', stored);
  expect(team.map(({ species }) => species)).toEqual(['garchomp', 'charizard', 'snorlax']);
  expect(checkTeam(team).errors).toBeUndefined();
  for (const broken of [null, 'x', {}, [1]]) expect(runInClient('return client.cleanTeam(data, input);', broken)).toEqual([]);
});

test('names are found however they are typed', () => {
  const url = pathToFileURL(path.join(__dirname, '../../client/src/utils/ja.js')).href;
  const code = `import { searchKey } from ${JSON.stringify(url)};
    process.stdout.write(JSON.stringify(['ふらえって（えいえん）', 'ﾎﾟﾘｺﾞﾝZ', ' １０まんボルト '].map(searchKey)));`;
  const keys = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code]));
  expect(keys).toEqual(['フラエッテ(エイエン)', 'ポリゴンz', '10マンボルト']);
});

test('a match is offered again until its result was seen, but only to the regulation it was played in', () => {
  const shown = runInClient(`
    const store = new Map();
    globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) };
    const match = { battleId: 'abc', options: { type: 'move' }, view: {}, events: [{ text: 'a' }], result: null };
    client.storeMatch('M-D', 'one', match, []);
    const results = [client.readMatch('M-D'), client.readMatch('M-E')];
    client.storeMatch('M-D', 'one', { ...match, options: null, result: { winner: 'player' } }, []);
    results.push(client.readMatch('M-D').match.result.winner);
    client.forgetMatch('two'); // another tab's match
    results.push(client.readMatch('M-D') !== null);
    client.forgetMatch('one');
    results.push(client.readMatch('M-D'));
    store.set('champions-match', '{broken');
    results.push(client.readMatch('M-D'));
    store.set('champions-match', JSON.stringify({ version: 0, regulation: 'M-D', id: 'one', match, team: [] }));
    results.push(client.readMatch('M-D'));
    globalThis.localStorage = { getItem() { throw new Error('refused'); }, setItem() { throw new Error('refused'); } };
    client.storeMatch('M-D', 'one', match, []);
    return [...results, client.readMatch('M-D')];`, null, 'storage.js');
  expect(shown[0]).toMatchObject({ regulation: 'M-D', team: [], match: { battleId: 'abc', events: [] } });
  expect(shown.slice(1)).toEqual([null, 'player', true, null, null, null, null]);
});

test('saved teams keep their slots, and a team from before there were several moves into the first', () => {
  const shown = runInClient(`
    const store = new Map([['champions-team', '[{"species":"garchomp"}]']]);
    globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
    const moved = client.readTeams();
    client.storeTeam(3, [{ species: 'gengar' }]);
    const several = client.readTeams();
    store.set('champions-teams', '{"selected":99,"teams":"x"}');
    return [moved, several, client.readTeams()];`, null, 'storage.js');
  expect(shown[0]).toEqual({ selected: 0, teams: [[{ species: 'garchomp' }], [], [], [], [], []] });
  expect(shown[1]).toEqual({ selected: 3, teams: [[{ species: 'garchomp' }], [], [], [{ species: 'gengar' }], [], []] });
  expect(shown[2]).toEqual({ selected: 0, teams: [[], [], [], [], [], []] });
});
