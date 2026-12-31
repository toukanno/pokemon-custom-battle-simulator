const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { checkTeam } = require('../../src/champions/team');

const url = (file) => JSON.stringify(pathToFileURL(path.join(__dirname, '../../client/src/utils', file)).href);

/** Runs code in a plain Node.js process, because the client is written as ES modules. `store` is what the browser keeps. */
function runInClient(code) {
  const script = `
    import { readFileSync } from 'node:fs';
    const store = new Map();
    globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) };
    const { mergeData } = await import(${url('pools.js')});
    const { cleanTeam, createMember } = await import(${url('champions.js')});
    const storage = await import(${url('storage.js')});
    const parties = await import(${url('parties.js')});
    const load = (name) => JSON.parse(readFileSync(${JSON.stringify(path.join(__dirname, '../../src/champions'))} + '/' + name));
    const data = load('data.json');
    const all = mergeData(data, load('data-all.json'), load('originals.json'));
    const build = (from, ids) => cleanTeam(from, ids.reduce((team, id) => [...team, createMember(from, id, team)], []));
    const save = (from, pool, name, team) => parties.newParty(name, parties.contentOf(from, pool, team));
    const run = () => { ${code} };
    process.stdout.write(JSON.stringify(await run()));`;
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { maxBuffer: 2 ** 26 }));
}

test('teams from before parties could be saved stay as they are, and slots remember their party', () => {
  const shown = runInClient(`
    store.set('champions-teams', JSON.stringify({ selected: 2, teams: [[{ species: 'garchomp' }], [], [{ species: 'gengar' }]] }));
    const before = [storage.readTeams(), storage.readLinks(), storage.readParties()];
    storage.storeTeam(1, [{ species: 'snorlax' }], 'champions', 'a');
    storage.storeSelected(0);
    const linked = [storage.readTeams(), storage.readLinks(), storage.readLinks('all')];
    storage.storeTeams([{ slot: 1, team: [{ species: 'milotic' }] }]);
    return [before, linked, storage.readLinks()];`);
  const none = [null, null, null, null, null, null];
  const [first, , third] = [[{ species: 'garchomp' }], [], [{ species: 'gengar' }]];
  expect(shown[0]).toEqual([{ selected: 2, teams: [first, [], third, [], [], []] }, none, []]);
  expect(shown[1]).toEqual([{ selected: 0, teams: [first, [{ species: 'snorlax' }], third, [], [], []] }, [null, 'a', null, null, null, null], none]);
  expect(shown[2]).toEqual(none);
});

test('saved parties come back whole, originals included, and broken entries are left out', () => {
  const { team, read, back, broken, refused } = runInClient(`
    const [one, two] = Object.keys(all.species).filter((id) => all.species[id].original);
    const team = build(all, [one, 'garchomp', two]);
    team[0] = { ...team[0], name: 'テスト', types: ['fire', 'ghost'], baseStats: [100, 110, 120, 130, 140, 150] };
    const party = save(all, 'all', '雨パ', team);
    const kept = storage.storeParties([party]);
    const read = storage.readParties();
    store.set('champions-parties', JSON.stringify([null, 3, { id: 'x' }, { ...party, team: [null] }, { ...party, pool: 'other' }, { ...party, look: 'x' }, party]));
    const broken = storage.readParties().length;
    store.set('champions-parties', '{broken');
    const none = storage.readParties().length;
    globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem() { throw new Error('full'); } };
    return { team, read, back: cleanTeam(all, read[0].team), broken: [broken, none], refused: [kept, storage.storeParties([party])] };`);
  expect(read).toHaveLength(1);
  expect(read[0]).toMatchObject({ name: '雨パ', pool: 'all' });
  expect(read[0].look.map(({ ja }) => ja)).toEqual(['テスト', 'ガブリアス', expect.any(String)]);
  expect(back).toEqual(team);
  expect(checkTeam(back, 'all').errors).toBeUndefined();
  expect(broken).toEqual([1, 0]);
  expect(refused).toEqual([true, false]);
});

test('names are tidied, and never given twice', () => {
  const shown = runInClient(`
    const named = (...names) => names.map((name) => ({ name }));
    return [parties.cleanPartyName('  雨\\n\\t パ  '), parties.cleanPartyName('\\u0000 '), [...parties.cleanPartyName('😀'.repeat(30))].length,
      parties.freeName('雨パ', named('晴れ')), parties.freeName('雨パ', named('雨パ', '雨パ 2')), parties.freeName('あ'.repeat(20), named('あ'.repeat(20))),
      parties.suggestName(data, build(data, ['garchomp']), [])];`);
  expect(shown).toEqual(['雨 パ', '', 20, '雨パ', '雨パ 3', `${'あ'.repeat(18)} 2`, 'ガブリアスのパーティ']);
});

test('a slot knows its party, and whether it was changed since', () => {
  const shown = runInClient(`
    const team = build(data, ['garchomp', 'gengar', 'snorlax']);
    const list = [save(data, 'champions', '晴れ', build(data, ['charizard'])), save(data, 'champions', '雨パ', team)];
    const other = save(all, 'all', '全部', build(all, ['garchomp', 'porygon2']));
    const inAll = cleanTeam(all, team);
    const tell = (from, pool, entry, link = null, saved = [...list, other]) => { const { party, kept } = parties.partyOf(from, pool, saved, entry, link); return [party?.name ?? null, kept]; };
    const changed = [{ ...team[0], points: { ...team[0].points, hp: team[0].points.hp === 1 ? 2 : 1 } }, ...team.slice(1)];
    return [tell(data, 'champions', team), tell(data, 'champions', team, list[1].id), tell(data, 'champions', changed, list[1].id), tell(data, 'champions', changed),
      tell(data, 'champions', team.toReversed()), tell(data, 'champions', []), tell(data, 'champions', team, 'deleted', [other]),
      tell(all, 'all', inAll, list[1].id), tell(all, 'all', [{ ...inAll[0], tera: 'fairy' }, ...inAll.slice(1)], list[1].id),
      tell(data, 'champions', cleanTeam(data, other.team))];`);
  expect(shown).toEqual([['雨パ', true], ['雨パ', true], ['雨パ', false], [null, false],
    [null, false], [null, false], [null, false],
    ['雨パ', true], ['雨パ', false],
    // What the regulation leaves of a party isn't that party.
    [null, false]]);
});

test('a party opens where no team is lost by it', () => {
  const shown = runInClient(`
    const [saved, one, two] = ['garchomp', 'gengar', 'snorlax'].map((id) => build(data, [id]));
    const list = [save(data, 'champions', '雨パ', saved)];
    const at = (teams, open) => parties.placeFor(data, 'champions', list, teams, open);
    return [at([one, [], two], 1), at([one, saved, two], 1), at([one, saved, []], 0), at([one, two, saved], 0), at([one, two, one], 1)];`);
  expect(shown).toEqual([{ place: 1, loses: false }, { place: 1, loses: false }, { place: 2, loses: false }, { place: 2, loses: false }, { place: 1, loses: true }]);
});

test('what the rules no longer allow is said when a party opens', () => {
  const shown = runInClient(`
    const party = save(data, 'champions', '雨パ', build(data, ['garchomp', 'gengar']));
    const told = (entry, from = data) => parties.lostFrom(entry, cleanTeam(from, entry.team));
    return [told(party), told(party, all), told({ ...party, team: [party.team[0], { ...party.team[1], species: 'gone' }] }), told({ ...party, team: [{ ...party.team[0], moves: ['gone'] }, party.team[1]] })];`);
  expect(shown).toEqual([null, null, 'ゲンガーは、今のルールで使えないので外しました。', '今のルールに合わせて、技や持ち物の一部を変えました。']);
});
