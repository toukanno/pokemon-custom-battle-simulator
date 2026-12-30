const { execFileSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { startMatch, playTurn, reviewMatch, decode, encode, Table } = require('../../src/champions/match');
const { startShared } = require('../../src/champions/shared');
const { checkTeam, createRandomTeam } = require('../../src/champions/team');
const { all, data } = require('../../src/champions/catalog');
const { cleanName, isOriginal } = require('../../src/champions/originals');
const { RULES } = require('../../src/champions/dex');
const { playTrials } = require('../../src/champions/trial');
const { copy } = require('../../src/champions/search');
const { imagine } = require('../../src/champions/guess');
const cpu = require('../../src/champions/cpu');
const { member, seededRandom } = require('./helpers');

const LEGENDS = ['dondoshishi', 'mitamagane', 'tsumabiryu'];
const IDS = ['kagariko', 'koketsuno', 'gankoura', 'uzurotoru', 'lumiveil', 'ikazuno', ...LEGENDS];
const usual = (id, more = {}) => {
  const { items, ...set } = all.species[id].set;
  return { species: id, item: items[0], ...structuredClone(set), ...more };
};
const PARTNERS = [member('garchomp', 'roughskin', null, ['dragonclaw', 'protect']), member('snorlax', 'thickfat', null, ['bodyslam'])];
const MADE = usual('kagariko', { name: 'ほのお/丸', types: ['water'], baseStats: [100, 180, 60, 60, 100, 100], ability: 'moxie', moves: ['bodyslam', 'judgment'], item: null });
const only = (error) => ({ errors: [error] });

test('all nine are playable from the start, in the bigger pool only', () => {
  expect(Object.keys(all.species).filter(isOriginal)).toEqual(IDS);
  expect(IDS.filter((id) => data.species[id])).toEqual([]);
  expect(checkTeam([usual('kagariko'), ...PARTNERS]).errors).toEqual(['使えないポケモンが含まれています。']);
  for (const id of IDS) {
    const { stats, sprite, doubles, abilities, moves, ja } = all.species[id];
    expect(checkTeam([usual(id), ...PARTNERS], 'all').errors).toBeUndefined();
    expect(checkTeam([{ species: id, ...doubles, item: doubles.items[0] }, ...PARTNERS], 'all').errors).toBeUndefined();
    const sum = stats.reduce((so, value) => so + value, 0);
    const [least, most] = LEGENDS.includes(id) ? [740, 780] : [500, 580];
    expect([id, sum >= least && sum <= most, Object.values(all.species).filter((entry) => entry.ja === ja).length]).toEqual([id, true, 1]);
    for (const side of ['front', 'back']) expect(existsSync(path.join(__dirname, `../../client/public/battle/${sprite}-${side}.webp`))).toBe(true);
    expect(abilities.length).toBeGreaterThan(280);
    expect(moves.length).toBeGreaterThan(780);
    // They would do nothing.
    for (const without of ['battlebond', 'disguise', 'multitype', 'zerotohero']) expect(abilities).not.toContain(without);
  }
});

test('a team takes two, with names, types and base stats within the limits', () => {
  const three = [usual('kagariko'), usual('ikazuno', { item: null }), usual('gankoura')];
  expect(checkTeam(three, 'all')).toEqual(only('オリジナルは1チーム2体までです。'));
  const pair = (one, two) => [usual('kagariko', one), usual('ikazuno', { item: null, ...two }), PARTNERS[0]];
  expect(checkTeam(pair({}, {}), 'all').team[0]).toMatchObject({ name: 'ヤカシャ', types: ['fire', 'dark'], baseStats: all.species.kagariko.stats });
  expect(checkTeam(pair({ name: 'そっくり' }, { name: 'そっくり' }), 'all')).toEqual(only('同じ名前のオリジナルは入れられません。'));
  const check = (own) => checkTeam(pair(own, {}), 'all').errors?.[0].replace('ヤカシャ：', '');
  for (const name of ['ガブリアス', 'イカヅノ', 'カイリュー']) expect(check({ name })).toBe('その名前のポケモンがいます。');
  for (const name of ['', '12345678901', 'あ\nい', 'あ\u200bい', ' あ', 'あ\u202eい', 7, {}]) expect(check({ name })).toBe('名前は10文字までで、見えない文字は使えません。');
  for (const types of [[], ['fire', 'fire'], ['fire', 'water', 'ice'], ['stellar'], ['sound'], 'fire', {}, 7, [{}]]) expect(check({ types })).toBe('タイプは1つか2つにしてください。');
  for (const baseStats of [[19, 100, 100, 100, 100, 100], [256, 60, 60, 60, 60, 60], [80.5, 80, 80, 80, 80, 80], [80, 80, 80], ['80', 80, 80, 80, 80, 80], 'x', 100, {}]) expect(check({ baseStats })).toBe('種族値は1つ20〜255にしてください。');
  for (const baseStats of [[255, 255, 255, 255, 255, 255], [20, 20, 20, 20, 20, 255]]) expect(check({ baseStats })).toBeUndefined();
  expect(check({ baseStats: [100, 100, 100, 100, 100, 100], types: ['steel'], name: '<b>ﾎﾉｵ</b>'.normalize('NFKC').slice(0, 10) })).toBeUndefined();
  expect(check({ ability: 'disguise' })).toBe('この特性は持てません。');
  expect(check({ moves: ['darkvoid'] })).toBe('覚えられない技が含まれています。');
  // What isn't theirs is dropped from anyone else.
  expect(checkTeam([{ ...PARTNERS[0], name: 'x', types: ['fire'], baseStats: [180, 180, 180, 20, 20, 20] }, PARTNERS[1], usual('kagariko')], 'all').team[0]).not.toHaveProperty('baseStats');
});

test('a battle goes by what was chosen, and shows the other side no more than that', () => {
  const foes = [usual('lumiveil', { ability: 'hugepower', baseStats: [180, 20, 150, 150, 80, 20] }), member('ditto', 'imposter', null, ['transform']), PARTNERS[1]];
  const started = startMatch({ team: [MADE, ...PARTNERS], opponentTeam: foes, pool: 'all' });
  expect(started.view.opponent.team[0]).toMatchObject({ ja: 'ルミヴェール', types: ['ice', 'fairy'], own: { baseStats: [180, 20, 150, 150, 80, 20] }, ability: null, item: null });
  const after = playTurn({ battleId: started.battleId, action: { type: 'select', order: [0, 1, 2], ms: 1000 } }, () => 0);
  expect(after.events.map(({ text }) => text)).toContain('ほのお/丸、出番だ！');
  expect(after.view.player.team[0]).toMatchObject({ ja: 'ほのお/丸', types: ['water'], maxHp: 177, stats: { atk: 180 + 20 + 32, spe: Math.floor((100 + 20 + 32) * 1.1) } });

  const table = new Table(decode(after.battleId));
  const [mine] = table.side('p1').active;
  expect(mine.getTypes()).toEqual(['Water']);
  // Leaving the field and coming back changes nothing.
  mine.clearVolatile();
  expect([mine.species.baseStats.atk, mine.getTypes(), mine.baseSpecies.types]).toEqual([180, ['Water'], ['Water']]);
  // Someone who copies it gets its stats, but not for good.
  const ditto = table.side('p2').pokemon.find(({ set }) => set.species === 'Ditto');
  ditto.transformInto(mine);
  expect([ditto.storedStats.atk, ditto.species.id, ditto.getTypes()]).toEqual([mine.storedStats.atk, 'kagariko', ['Water']]);
  ditto.clearVolatile();
  expect([ditto.species.id, ditto.storedStats.atk < 90]).toEqual(['ditto', true]);

  const review = reviewMatch({ battleId: after.battleId, step: 1 });
  expect(review.view.player.team[0].ja).toBe('ほのお/丸');
  const stolen = decode(after.battleId);
  stolen.opponent[0].baseStats = [256, 180, 180, 180, 180, 180];
  expect(decode(encode(stolen))).toBeNull();
});

test('the CPU goes by the base stats it is shown, not by the usual ones', () => {
  const bulky = [180, 20, 20, 20, 20, 20];
  const started = startMatch({ team: [PARTNERS[0], PARTNERS[1], usual('kagariko', { baseStats: bulky, types: ['steel'] })], pool: 'all', opponentTeam: [usual('ikazuno'), ...PARTNERS], difficulty: 'hard' });
  const table = new Table(decode(started.battleId));
  const seen = table.logs.p2.state.opponent.team[2];
  expect(cpu.foe(seen)).toMatchObject({ types: ['steel'], stats: { hp: 180 + 75 + 32, atk: 20 + 20 + 32 } });
  // So do the guesses of the CPU that plays ahead.
  const begun = new Table(decode(playTurn({ battleId: started.battleId, action: { type: 'select', order: [0, 1, 2], ms: 1000 } }, () => 0).battleId));
  const next = copy(begun, seededRandom(3));
  imagine(next, 'p2', seededRandom(3));
  const guessed = next.side('p1').pokemon.find(({ set }) => set.species === 'Kagariko');
  expect([guessed.maxhp > 250, guessed.getTypes()]).toEqual([true, ['Steel']]);
});

test('random teams have two at most, and none where they are left out', () => {
  const random = seededRandom(12);
  for (const style of ['singles', 'doubles']) {
    const counts = Array.from({ length: 150 }, () => {
      const team = createRandomTeam(random, 1, 'all', style);
      expect(checkTeam(team, 'all', style).errors).toBeUndefined();
      return team.filter(({ species }) => isOriginal(species)).length;
    });
    expect([Math.max(...counts) <= 2, counts.some((count) => count > 0), counts.some((count) => count === 0)]).toEqual([true, true, true]);
    expect(Array.from({ length: 40 }, () => createRandomTeam(random, 1, 'all', style, ['original', 'originallegend'])).flat().some(({ species }) => isOriginal(species))).toBe(false);
  }
  expect(createRandomTeam(random).some(({ species }) => isOriginal(species))).toBe(false);
  expect(checkTeam([usual('kagariko'), ...PARTNERS], 'all', 'singles', ['original'])).toEqual(only('ヤカシャ：この対戦はオリジナルなしです。'));
});

test('the legendary three can be left out alone, and come one at a time in random teams', () => {
  const [legends, others] = [LEGENDS, IDS.filter((id) => !LEGENDS.includes(id))].map((ids) => ids.map((id) => usual(id, { item: null })));
  const allowed = (entry, without) => !checkTeam([entry, ...PARTNERS], 'all', 'singles', without).errors;
  const allow = (list, without) => list.map((entry) => allowed(entry, without));
  expect([allow(legends, ['originallegend']), allow(others, ['originallegend'])].map((list) => new Set(list))).toEqual([new Set([false]), new Set([true])]);
  expect([allow(legends, ['original']), allow(others, ['original'])].map((list) => new Set(list))).toEqual([new Set([true]), new Set([false])]);
  expect(allow(legends, ['legendary', 'mythical', 'sublegendary'])).toEqual([true, true, true]);
  expect(checkTeam([legends[0], ...PARTNERS], 'all', 'singles', ['originallegend'])).toEqual(only('ドンドシシ：この対戦はオリジナル伝説級なしです。'));
  // The limit of two is for all nine together.
  expect(checkTeam([legends[0], legends[1], PARTNERS[0]], 'all').errors).toBeUndefined();
  expect(checkTeam([legends[0], others[0], legends[1]], 'all')).toEqual(only('オリジナルは1チーム2体までです。'));
  const random = seededRandom(5);
  for (const style of ['singles', 'doubles']) {
    const counts = Array.from({ length: 400 }, () => createRandomTeam(random, 1, 'all', style).filter(({ species }) => LEGENDS.includes(species)).length);
    expect(Math.max(...counts)).toBe(1);
    const share = counts.filter(Boolean).length / counts.length;
    expect([share > 0.03, share < 0.2]).toEqual([true, true]);
  }
});

test('a saved team keeps its monsters when they were given other names', () => {
  const url = (file) => JSON.stringify(pathToFileURL(path.join(__dirname, '../../client/src/utils', file)).href);
  const script = `
    import { readFileSync } from 'node:fs';
    const { mergeData } = await import(${url('pools.js')});
    const { cleanTeam } = await import(${url('champions.js')});
    const { readTeamText } = await import(${url('teamText.js')});
    const load = (name) => JSON.parse(readFileSync(${JSON.stringify(path.join(__dirname, '../../src/champions'))} + '/' + name));
    const all = mergeData(load('data.json'), load('data-all.json'), load('originals.json'));
    const saved = (species, name) => ({ species, name, types: ['ice'], baseStats: [90, 91, 92, 93, 94, 95], ability: 'mysticpower', moves: ['surf', 'spore'], item: 'leftovers', nature: 'bold', points: { hp: 32 } });
    process.stdout.write(JSON.stringify({
      teams: [['kagariko', 'カガリコ'], ['koketsuno', 'コケツノ'], ['uzurotoru', 'ウズロトル'], ['uzurotoru', 'うちの子']].map((entry) => cleanTeam(all, [saved(...entry)])[0]),
      text: readTeamText(all, 'コケツノ @ たべのこし\\n名前: コケツノ\\nタイプ: くさ / どく\\n特性: ふしぎなちから\\n技: なみのり'),
    }));`;
  const { teams, text } = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { maxBuffer: 2 ** 26 }));
  expect(teams.map(({ name }) => name)).toEqual(['ヤカシャ', 'ブシヅノ', 'ウズガミ', 'うちの子']);
  for (const entry of teams) expect(entry).toMatchObject({ types: ['ice'], baseStats: [90, 91, 92, 93, 94, 95], ability: 'mysticpower', moves: ['surf', 'spore'], item: 'leftovers', nature: 'bold' });
  expect(text).toMatchObject({ changes: [], teams: [{ team: [{ species: 'koketsuno', name: 'ブシヅノ', ability: 'mysticpower' }] }] });
});

test('they play in doubles, for two people and in tests of a team', () => {
  const team = [usual('kagariko'), usual('koketsuno'), ...PARTNERS];
  const { games } = playTrials({ team, pool: 'all', style: 'doubles', games: 2 }, seededRandom(2));
  expect(games.every(({ winner }) => ['player', 'opponent', 'draw'].includes(winner))).toBe(true);
  const { seats } = startShared({ team: [MADE, ...PARTNERS], opponentTeam: [usual('gankoura'), ...PARTNERS], pool: 'all' });
  expect([seats[0].view.opponent.team[0].ja, seats[1].view.opponent.team[0].ja]).toEqual(['ガンコウラ', 'ほのお/丸']);
});

test('every ability and move they can choose runs in a battle', () => {
  const { dex } = RULES.all;
  const { abilities, moves } = all.species.kagariko;
  expect(abilities.filter((id) => !dex.abilities.get(id).exists)).toEqual([]);
  expect(moves.filter((id) => !dex.moves.get(id).exists)).toEqual([]);
  // Each battle tries another ability and four other moves.
  for (let i = 0; i < Math.max(abilities.length, moves.length / 4); i += 1) {
    const tried = Array.from({ length: 4 }, (_, place) => moves[(i * 4 + place) % moves.length]);
    const team = [usual('gankoura', { ability: abilities[i % abilities.length], moves: tried, item: 'leftovers' }), ...PARTNERS];
    const table = new Table({ seed: [i, 2, 3, 4], player: checkTeam(team, 'all').team, opponent: checkTeam([usual('uzurotoru'), ...PARTNERS], 'all').team, pool: 'all', difficulty: 'hard', turns: [] });
    for (const side of ['p1', 'p2']) expect(table.battle.choose(side, 'team 123')).toBe(true);
    for (let turn = 0; turn < 4 && !table.battle.ended; turn += 1) {
      for (const side of ['p1', 'p2']) {
        if (!table.request(side)) continue;
        const wanted = side === 'p1' && !table.request(side).forceSwitch && table.battle.choose(side, `move ${tried[turn]}`);
        if (!wanted) table.battle.choose(side, 'default');
      }
      table.readLog();
    }
    expect(table.logs.p1.events.length).toBeGreaterThan(0);
  }
});

test('the client keeps, writes out and reads back what was chosen', () => {
  const url = (file) => JSON.stringify(pathToFileURL(path.join(__dirname, '../../client/src/utils', file)).href);
  const names = ['  ほのお　丸  ', 'a\nb\tc', 'ﾋﾟｶﾁｭ', 'か\u3099く', 'あ\u200b\u202eい\u3164', '名前: a / b', '【チーム1】', 'x@y:z', '👨‍👩‍👧の子', 'ab\u0301\u0301\u0301c', 'とても長い名前を付けてみる', '\u1100\u200d\u1161', '', '\u0000'];
  const { battleId } = startMatch({ team: [MADE, ...PARTNERS], opponentTeam: [MADE, usual('ikazuno'), PARTNERS[0]], pool: 'all' });
  const script = `
    import { readFileSync } from 'node:fs';
    const { mergeData } = await import(${url('pools.js')});
    const { cleanTeam, createMember, spriteUrls } = await import(${url('champions.js')});
    const { cleanName, infoOf, nameProblem } = await import(${url('originals.js')});
    const { withDoubles } = await import(${url('styles.js')});
    const { canJoin, recruit } = await import(${url('challenge.js')});
    const { opponentTeam } = await import(${url('series.js')});
    const { readTeamText, teamToText } = await import(${url('teamText.js')});
    const load = (name) => JSON.parse(readFileSync(${JSON.stringify(path.join(__dirname, '../../src/champions'))} + '/' + name));
    const all = mergeData(load('data.json'), load('data-all.json'), load('originals.json'));
    const make = (id, more) => ({ ...createMember(all, id, []), item: null, ...more });
    const names = ${JSON.stringify(names)}.map((name) => cleanName(all, name));
    const made = names.filter(Boolean).map((name) => [make('kagariko', { name, types: ['ghost'], baseStats: [20, 180, 20, 180, 20, 180], ability: 'hugepower', moves: ['extremespeed', 'spore'] }), make('typenull'), make('veluza')]);
    const three = [make('kagariko', { name: 'おなじ' }), make('ikazuno', { name: 'おなじ', baseStats: [200, 1, 1, 1, 1, 1] }), make('gankoura'), make('garchomp')];
    const text = teamToText(all, three);
    process.stdout.write(JSON.stringify({
      borrowed: opponentTeam(${JSON.stringify({ battleId })}), names, made, read: made.map((team) => readTeamText(all, teamToText(all, team))),
      kept: cleanTeam(all, three), warned: readTeamText(all, text).changes, first: teamToText(all, made[0]).split('\\n').slice(0, 5), old: cleanTeam(all, [{ species: 'kagariko', moves: ['surf'] }]),
      join: [canJoin(all, three.slice(0, 2), three[2], 0), canJoin(all, [...three.slice(0, 2), three[3]], three[2], 2), canJoin(all, three.slice(3), three[2], 0)],
      doubles: createMember(withDoubles(all, load('data-doubles.json')), 'koketsuno', []).moves, sprites: spriteUrls('ember', true), info: infoOf(all, three[0]).ja,
      problems: [nameProblem(all, 'kagariko', 'ピカチュウ', []), nameProblem(all, 'kagariko', 'ヤカシャ', []), nameProblem(all, 'kagariko', 'あ', ['あ']), nameProblem(all, 'kagariko', '', [])],
    }));`;
  const result = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { maxBuffer: 2 ** 26 }));
  // What the client takes from a finished match goes back to the server in the next one.
  expect(result.borrowed.map(({ name }) => name)).toEqual(['ほのお/丸', 'イカヅノ', undefined]);
  expect(checkTeam(result.borrowed, 'all').errors).toBeUndefined();
  expect(result.names).toEqual(names.map(cleanName));
  expect(result.names).toEqual(result.names.map(cleanName));
  expect(result.names.slice(0, 5)).toEqual(['ほのお 丸', 'a b c', 'ピカチュ', 'がく', 'あい']);
  result.made.forEach((team, index) => {
    expect(result.read[index]).toMatchObject({ changes: [], teams: [{ team: [team[0], { species: 'typenull' }, { species: 'veluza' }] }] });
    expect(checkTeam(team, 'all').errors).toBeUndefined();
  });
  expect(result.first).toEqual(['ヤカシャ', '名前: ほのお 丸', 'タイプ: ゴースト', '種族値: 20-180-20-180-20-180', '特性: ちからもち']);
  expect(result.kept).toMatchObject([{ name: 'おなじ' }, { name: 'イカヅノ', baseStats: all.species.ikazuno.stats }, { species: 'garchomp' }]);
  expect(result.warned).toEqual(['イカヅノの名前', 'イカヅノの種族値', 'ガンコウラ（オリジナルは2体まで）']);
  expect(result.old).toMatchObject([{ name: 'ヤカシャ', types: ['fire', 'dark'], baseStats: all.species.kagariko.stats, moves: ['surf'] }]);
  expect(result.join).toEqual([true, false, true]);
  expect(result).toMatchObject({ doubles: all.species.koketsuno.doubles.moves, sprites: ['/battle/ember-back.webp', '/battle-mark.svg'], info: 'おなじ' });
  expect(result.problems).toEqual(['その名前のポケモンがいます。', null, '同じ名前のオリジナルがチームにいます。', '名前を入れてください。']);
});
