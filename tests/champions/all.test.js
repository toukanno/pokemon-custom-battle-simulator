const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { routeApi } = require('../../src/battleApi');
const { startMatch, playTurn, decode, Table } = require('../../src/champions/match');
const { checkTeam, createRandomTeam, TERA_TYPES } = require('../../src/champions/team');
const { data, all } = require('../../src/champions/catalog');
const { estimate } = require('../../src/champions/estimate');
const extra = require('../../src/champions/data-all.json');
const { member, act, seededRandom } = require('./helpers');

const tera = (species, ability, item, moves, type, more = {}) => member(species, ability, item, moves, { tera: type, ...more });
const TEAM = [
  tera('garchomp', 'roughskin', 'lifeorb', ['dragonclaw', 'terablast', 'swordsdance', 'protect'], 'fire'),
  tera('shedinja', 'wonderguard', 'heavydutyboots', ['shadowsneak', 'xscissor', 'willowisp'], 'electric'),
  tera('charizard', 'blaze', 'charizarditey', ['flamethrower', 'airslash', 'protect', 'roost'], 'dragon'),
];
const WALLS = [
  tera('snorlax', 'thickfat', 'leftovers', ['splash', 'bodyslam'].filter((id) => all.species.snorlax.moves.includes(id)), 'normal'),
  tera('porygon2', 'trace', 'eviolite', ['recover', 'triattack'], 'fairy'), tera('chansey', 'naturalcure', null, ['softboiled', 'thunderwave'], 'ghost'),
];

function begin(order = [0, 1, 2], opponentTeam = WALLS, team = TEAM) {
  const started = startMatch({ team, opponentTeam, difficulty: 'hard', pool: 'all' });
  return playTurn({ battleId: started.battleId, action: { type: 'select', order, ms: 1000 } }, () => 0);
}

test('the bigger pool only adds, and describes everything it adds', () => {
  for (const key of ['species', 'megas', 'moves', 'abilities', 'items']) expect(Object.keys(extra[key]).filter((id) => data[key][id])).toEqual([]);
  expect(Object.keys(all.species).length).toBeGreaterThan(1100);
  for (const id of ['porygon2', 'shedinja', 'landorustherian', 'zaciancrowned', 'zapdos']) expect(all.species[id]).toBeDefined();
  for (const [id, item] of Object.entries(extra.items)) expect([id, Boolean(item.ja && (item.note || item.mega))]).toEqual([id, true]);
  for (const id of Object.keys(extra.abilities)) expect([id, Boolean(extra.abilityNotes[id])]).toEqual([id, true]);
  for (const [id, { abilities, moves, types }] of Object.entries(extra.species)) {
    expect([id, abilities.every((entry) => all.abilities[entry]), moves.every((entry) => all.moves[entry]), types.length > 0]).toEqual([id, true, true, true]);
  }
  // What is in the regulation keeps its numbers, moves and default set.
  for (const [id, { moves, ...rest }] of Object.entries(data.species)) {
    const { moves: more, ...same } = all.species[id];
    expect(same).toEqual(rest);
    expect(more.filter((move) => !moves.includes(move)).every((move) => move === 'terablast')).toBe(true);
  }
  expect(all.rank.every((id) => all.species[id])).toBe(true);
});

test('every Pokémon can be used with its default set', () => {
  const wrong = Object.entries(all.species).flatMap(([species, { set: { items, ...set } }]) => {
    const others = ['snorlax', 'milotic', 'gengar'].filter((id) => all.species[id].num !== all.species[species].num).slice(0, 2);
    const team = [{ species, ...set, item: items[0] }, ...others.map((id) => ({ species: id, ...all.species[id].set, item: null }))];
    return checkTeam(team, 'all').errors ?? [];
  });
  expect(wrong).toEqual([]);
});

test('random teams are legal, and lean towards what is used', () => {
  const random = seededRandom(5);
  const teams = Array.from({ length: 40 }, () => createRandomTeam(random, 1, 'all'));
  for (const team of teams) expect([team.length, checkTeam(team, 'all').errors]).toEqual([6, undefined]);
  expect(teams.flat().some(({ species }) => !data.species[species])).toBe(true);
  expect(teams.flat().every(({ species }) => all.rank.includes(species))).toBe(true);
});

test('the regulation knows nothing of the other pool', () => {
  expect(checkTeam(WALLS).errors[0]).toBe('使えないポケモンが含まれています。');
  const own = [TEAM[0], TEAM[2], { ...WALLS[0], moves: ['bodyslam'] }].map((entry) => ({ ...entry, moves: entry.moves.filter((id) => id !== 'terablast') }));
  expect(checkTeam(own).team.every((entry) => !('tera' in entry))).toBe(true);
  const started = startMatch({ team: own });
  expect(started.pool).toBe('champions');
  const match = act(started, { type: 'select', order: [0, 1, 2] }, () => 0);
  if (match.options.type === 'move') expect(match.options.canTera).toBeUndefined();
  expect(() => act(match, { type: 'move', move: match.options.moves[0].id, tera: true }, () => 0)).toThrow('テラスタル');
  expect(routeApi('POST', '/api/champions/start', { team: own, pool: 'everything' }).statusCode).toBe(400);
  expect(routeApi('POST', '/api/champions/random-team', { pool: 'all' }).payload.team[0].tera).toBeDefined();
});

test('a form and the item that makes it belong together', () => {
  const zacian = (species, item) => checkTeam([tera(species, 'intrepidsword', item, ['playrough'], 'fairy'), ...WALLS.slice(1)], 'all').errors;
  expect(zacian('zaciancrowned', 'rustedsword')).toBeUndefined();
  expect(zacian('zaciancrowned', 'lifeorb')).toHaveLength(1);
  expect(zacian('zacian', 'rustedsword')).toHaveLength(1);
  expect(checkTeam([tera('ogerponwellspring', 'waterabsorb', 'wellspringmask', ['ivycudgel'], 'fire'), ...WALLS.slice(1)], 'all').errors).toHaveLength(1);
});

test('a Pokémon Terastallizes once for its side, and never one that can Mega Evolve', () => {
  let match = begin();
  expect(match.options).toMatchObject({ canTera: 'fire', canMega: false });
  expect(match.view.opponent.team[0].tera).toBeUndefined();
  match = act(match, { type: 'move', move: 'terablast', tera: true }, () => 0);
  const event = match.events.find(({ type, side }) => type === 'tera' && side === 'player');
  expect(event).toMatchObject({ text: 'ガブリアスはほのおタイプにテラスタルした！', tera: 'fire' });
  expect(match.view.player).toMatchObject({ teraUsed: true, team: [{ types: ['fire'], baseTypes: ['dragon', 'ground'], tera: 'fire' }, {}, {}] });
  expect(match.options.canTera).toBeUndefined();
  expect(match.options.moves.find(({ id }) => id === 'terablast').type).toBe('fire');
  // It stays changed after it has left and come back.
  match = act(match, { type: 'switch', index: 1 }, () => 0);
  expect(match.options.canTera).toBeUndefined();
  if (!match.view.player.team[1].fainted) match = act(match, { type: 'switch', index: 0 }, () => 0);
  expect(match.view.player.team[0].types).toEqual(['fire']);

  const stone = begin([2, 0, 1]);
  expect(stone.options).toMatchObject({ canMega: true });
  expect(stone.options.canTera).toBeUndefined();
  // The side's Mega Evolution leaves the other two their Terastallization.
  const evolved = act(stone, { type: 'move', move: 'protect', mega: true }, () => 0);
  expect(evolved.options.canTera).toBeUndefined();
  expect(act(evolved, { type: 'switch', index: 0 }, () => 0).options.canTera).toBe('fire');
});

test('ヌケニン has one HP, and only what is super effective gets through', () => {
  const match = begin([1, 0, 2]);
  expect(match.view.player.team.find(({ index }) => index === 1)).toMatchObject({ ja: 'ヌケニン', maxHp: 1 });
  const against = begin([0, 1, 2], [TEAM[1], ...WALLS.slice(1)]);
  expect(against.options.moves.find(({ id }) => id === 'dragonclaw').effectiveness).toBe(1);
  const table = new Table(decode(against.battleId));
  const foe = { ...table.logs.p1.state.opponent.team[0], ability: 'wonderguard', stats: { hp: 1, atk: 100, def: 65, spa: 50, spd: 50, spe: 60 }, hp: 1 };
  const me = { species: 'garchomp', types: ['dragon', 'ground'], ability: 'roughskin', item: null, status: null, boosts: {}, effects: [], hp: 180, stats: { hp: 180, atk: 180, def: 110, spa: 90, spd: 100, spe: 150 } };
  const calm = { weather: null, fields: [] };
  expect(estimate('dragonclaw', me, foe, calm)).toBe(0);
  expect(estimate('stoneedge', me, foe, calm)).toBeGreaterThan(0);
});

test('the CPU’s estimate knows Tera types and しんかのきせき', () => {
  const me = { species: 'garchomp', types: ['dragon', 'ground'], ability: 'roughskin', item: null, status: null, boosts: {}, effects: [], hp: 180, stats: { hp: 180, atk: 180, def: 110, spa: 90, spd: 100, spe: 150 } };
  const wall = { species: 'porygon2', types: ['normal'], ability: 'trace', item: null, status: null, boosts: {}, effects: [], hp: 190, stats: { hp: 190, atk: 90, def: 140, spa: 120, spd: 120, spe: 70 } };
  const calm = { weather: null, fields: [] };
  const plain = estimate('earthquake', me, wall, calm);
  expect(estimate('earthquake', me, { ...wall, item: 'eviolite' }, calm)).toBeLessThan(plain * 0.7);
  // It does nothing for a Pokémon that has no stage left to grow into.
  expect(estimate('earthquake', me, { ...wall, species: 'snorlax', item: 'eviolite' }, calm)).toBeCloseTo(plain);
  const ground = { ...me, tera: 'ground', baseTypes: me.types, types: ['ground'] };
  const fire = { ...me, tera: 'fire', baseTypes: me.types, types: ['fire'] };
  expect(estimate('earthquake', ground, wall, calm) / plain).toBeCloseTo(4 / 3);
  expect(estimate('earthquake', fire, wall, calm)).toBeCloseTo(plain);
  expect(estimate('terablast', fire, wall, calm)).toBeGreaterThan(estimate('terablast', me, wall, calm) * 1.4);
});

test('the client merges the data and keeps its teams like the server expects', () => {
  const url = (file) => JSON.stringify(pathToFileURL(path.join(__dirname, '../../client/src/utils', file)).href);
  const script = `
    import { readFileSync } from 'node:fs';
    globalThis.localStorage = { store: {}, getItem(key) { return this.store[key] ?? null; }, setItem(key, value) { this.store[key] = value; }, removeItem(key) { delete this.store[key]; } };
    const { mergeData } = await import(${url('pools.js')});
    const { cleanTeam, createMember, calculateStats } = await import(${url('champions.js')});
    const storage = await import(${url('storage.js')});
    const { TERA_TYPES } = await import(${url('ja.js')});
    const { readTeamText, teamToText } = await import(${url('teamText.js')});
    const load = (name) => JSON.parse(readFileSync(${JSON.stringify(path.join(__dirname, '../../src/champions'))} + '/' + name));
    const all = mergeData(load('data.json'), load('data-all.json'));
    const team = ['shedinja', 'porygon2', 'charizard', 'ogerponwellspring'].reduce((sum, id) => [...sum, createMember(all, id, sum)], []);
    const unread = Object.keys(all.species).filter((id) => { const [one] = [[createMember(all, id, [])]]; const read = readTeamText(all, teamToText(all, one)); return JSON.stringify(read.teams?.[0].team) !== JSON.stringify(cleanTeam(all, one)) || read.changes.length > 0; });
    storage.storeTeam(0, [{ species: 'garchomp' }]);
    const first = storage.readTeams('all').teams[0];
    storage.storeTeam(0, team, 'all');
    process.stdout.write(JSON.stringify({
      all, team, first, unread, types: TERA_TYPES, own: storage.readTeams().teams[0], other: storage.readTeams('all').teams[0].length,
      cleaned: cleanTeam(all, [{ ...team[0], tera: 'sound' }, { ...team[3], tera: 'fire', item: 'leftovers' }]), hp: calculateStats(all.species.shedinja.stats, { hp: 32 }, 'hardy').hp,
    }));`;
  const result = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { maxBuffer: 2 ** 26 }));
  expect(result.all).toEqual(JSON.parse(JSON.stringify(all)));
  expect(checkTeam(result.team, 'all').errors).toBeUndefined();
  expect(result.unread).toEqual([]);
  expect(result).toMatchObject({ first: [{ species: 'garchomp' }], own: [{ species: 'garchomp' }], other: 4, hp: 1, types: TERA_TYPES });
  expect(result.cleaned).toMatchObject([{ tera: all.tera.shedinja }, { tera: 'water', item: 'wellspringmask' }]);
});
