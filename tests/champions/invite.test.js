const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { routeApi } = require('../../src/battleApi');
const { createRandomTeam } = require('../../src/champions/team');
const { createMonsterTeam } = require('../../src/champions/monsters');
const { startMatch } = require('../../src/champions/match');
const { seededRandom } = require('./helpers');

const file = (name) => pathToFileURL(path.join(__dirname, '..', '..', name)).href;

/** Runs a script against the client's own modules, which Jest can't load, and gives back what it returns. */
function inClient(body, input) {
  const script = `
    import { readFileSync } from 'node:fs';
    import { cleanMessage, describeReply, isInvite, openInvite, readInvite, writeInvite } from '${file('client/src/utils/invite.js')}';
    import { mergeData } from '${file('client/src/utils/pools.js')}';
    const read = (name) => JSON.parse(readFileSync(new URL('${file('src/champions/')}' + name)));
    const champions = read('data.json');
    const data = { champions, all: mergeData(champions, read('data-all.json'), read('originals.json')) };
    const input = JSON.parse(readFileSync(0));
    const link = (content) => '#c=' + Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)).toString('base64url');
    console.log(JSON.stringify((() => { ${body} })()));`;
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', input: JSON.stringify(input ?? null), maxBuffer: 1 << 26 }));
}

test('a team comes out of its link as it went in, and can be played against', () => {
  const random = seededRandom(11);
  const teams = [];
  for (let i = 0; i < 12; i += 1) {
    for (const pool of ['champions', 'all']) for (const style of ['singles', 'doubles']) teams.push({ pool, style, message: '勝てるもんなら勝ってみ', team: createRandomTeam(random, 1, pool, style) });
    teams.push({ pool: 'all', style: 'singles', message: '', team: createMonsterTeam(random, 1, 'singles', []) });
  }
  const opened = inClient(`return input.map((entry) => {
    const url = new URL(writeInvite('https://example.com', entry));
    return { rest: url.pathname + url.search, length: url.href.length, opened: openInvite(data[entry.pool], readInvite(url.hash)) };
  });`, teams);
  opened.forEach((entry, index) => {
    const { team, ...rest } = teams[index];
    expect(entry.rest).toBe('/');
    expect(entry.length).toBeLessThan(2000);
    expect(entry.opened).toMatchObject(rest);
    expect(entry.opened.team).toMatchObject(team);
    expect(routeApi('POST', '/api/champions/check-team', entry.opened).payload).toEqual({ ok: true });
  });
  const { pool, style, team: opponentTeam } = opened[1].opened;
  expect(startMatch({ team: opponentTeam, opponentTeam, pool, style, difficulty: 'hard' }).options.type).toBe('select');
}, 60_000);

test('a link that was cut or written by hand gives nothing, or a team that keeps the rules', () => {
  const team = createRandomTeam(seededRandom(3), 1, 'all', 'singles');
  const results = inClient(`
    const whole = new URL(writeInvite('https://example.com', { team: input, pool: 'all', style: 'singles', message: 'a' })).hash;
    const members = JSON.parse(Buffer.from(whole.slice(3), 'base64url'))[4];
    const good = [1, 'all', 'singles', 'a', members];
    const at = (index, value) => good.map((entry, place) => (place === index ? value : entry));
    const first = (change) => at(4, [change(members[0]), ...members.slice(1)]);
    const open = (hash) => { const letter = readInvite(hash); return letter && openInvite(data[letter.pool], letter); };
    const nothing = ['', '#', '#c=', '#c=%20', '#c=' + 'A'.repeat(9000), whole.slice(0, 80), whole + '!', '#x' + whole.slice(2), link('null'), link('{}'), link('7'), link('[]'),
      link(at(0, 2)), link(at(1, 'constructor')), link(at(1, null)), link(at(2, '__proto__')), link(at(4, null)), link(at(4, {})), link(at(4, [])), link(at(4, members.slice(0, 2))), link(at(4, [...members, ...members])),
      link(at(4, [null, 7, 'x'])), link(at(4, [members[0], members[0], members[1]])), ...['constructor', '__proto__', 'nosuch', ['garchomp'], { toString: 1 }, null].map((id) => link(first((entry) => [id, ...entry.slice(1)])))].map(open);
    const odd = [
      first((entry) => entry.slice(0, 1)),
      first((entry) => [entry[0], ['leftovers'], ['x'], {}, 'zz', 'moves', []]),
      first((entry) => [entry[0], 'constructor', '__proto__', '__proto__', [999, -5, 1e9, 0.5, null, '66'], [['x'], null, '__proto__', 'nosuch'], '__proto__']),
      first(() => ['uzurotoru', 'leftovers', 'nosuch', 'hardy', [1, 2, 3], ['tackle'], 'fire', '<img src=x onerror=alert(1)>\\u202E', ['fire', 'fire', 'x', 'ice'], [999, 1, 1, 1, 1, 1]]),
      at(3, { toString: 'x' }),
    ].map((content) => open(link(content)));
    return { nothing, odd };`, team);
  for (const entry of results.nothing) expect(entry).toBeNull();
  for (const entry of results.odd) {
    expect(entry.team).toHaveLength(6);
    expect(routeApi('POST', '/api/champions/check-team', entry).payload).toEqual({ ok: true });
  }
  expect([...results.odd[3].team[0].name].length).toBeLessThanOrEqual(10);
  expect(results.odd[4].message).toBe('');
}, 60_000);

test('the message is one short line that can be seen', () => {
  const messages = inClient("return input.map((text) => cleanMessage(text));", ['  a\n\tb  ', '\u202Eabc\u200B\u0007', 'あ'.repeat(90), '👨‍👩‍👧', '\u3164', 7, null, ['x'], '<b>x</b>']);
  expect(messages.slice(0, 3)).toEqual(['a b', 'abc', 'あ'.repeat(40)]);
  expect(messages.slice(4)).toEqual(['', '', '', '', '<b>x</b>']);
});

test('the answer to send back is one line', () => {
  const lines = inClient(`return [
    describeReply({ message: 'こい', tries: 1 }, { winner: 'player', turn: 7, left: 2 }),
    describeReply({ message: '', tries: 3 }, { winner: 'opponent', turn: 4, left: 0 }),
    describeReply({ message: '', tries: 1 }, { winner: 'draw', turn: 30, left: 1 })];`);
  expect(lines).toEqual(['挑戦状「こい」の結果：7ターンで勝った（残り2匹）', '挑戦状の結果：3回目の挑戦、4ターンで負けた', '挑戦状の結果：30ターンで引き分けた']);
});

test('the server says why a team can not be sent', () => {
  const ask = (body) => routeApi('POST', '/api/champions/check-team', body);
  const team = createRandomTeam(seededRandom(5), 1, 'champions', 'singles');
  expect(ask({ team, pool: 'champions', style: 'singles' }).statusCode).toBe(200);
  for (const body of [{}, { team: [] }, { team: 'x' }, { team: [null, null, null] }, { team: [team[0], team[0], team[1]] }, { team, pool: 'constructor' }, { team, style: '__proto__' }, { team: team.slice(0, 3), style: 'doubles' }]) {
    const { statusCode, payload } = ask(body);
    expect([statusCode, typeof payload.error]).toEqual([400, 'string']);
  }
});
