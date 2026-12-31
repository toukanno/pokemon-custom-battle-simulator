const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { dex } = require('../../src/champions/dex');
const { checkTeam, toSimulatorTeam } = require('../../src/champions/team');
const server = require('../../src/champions/team');
const { TEAM, begin, playOut, seededRandom } = require('./helpers');
const data = require('../../src/champions/data.json');

const url = (file) => pathToFileURL(path.join(__dirname, '../../client/src', file)).href;

// The client is written as ES modules, which Jest doesn't load without a
// transform, so its pure functions run in a plain Node.js process instead.
function runInClient(code, input = null, file = 'champions.js') {
  const script = `
    import { readFileSync } from 'node:fs';
    import * as client from ${JSON.stringify(url(`utils/${file}`))};
    const data = JSON.parse(readFileSync(${JSON.stringify(path.join(__dirname, '../../src/champions/data.json'))}));
    const input = JSON.parse(readFileSync(0));
    const run = (client, data, input) => { ${code} };
    process.stdout.write(JSON.stringify(await run(client, data, input)));`;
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
  const limits = runInClient('return { size: client.TEAM_SIZE, points: client.MAX_POINTS, perStat: client.MAX_POINTS_PER_STAT };');
  expect(limits).toEqual({ size: server.TEAM_SIZE, points: server.MAX_POINTS, perStat: server.MAX_POINTS_PER_STAT });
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
  const code = `import { searchKey } from ${JSON.stringify(url('utils/ja.js'))};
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

test('a hit is shown before the remark on it, with the HP that is left', () => {
  const events = [
    { type: 'move', side: 'player', move: 'x', state: 'a' },
    { type: 'effectiveness', side: 'opponent', effectiveness: 2, state: 'a' },
    { type: 'critical', side: 'opponent', state: 'a' },
    { type: 'damage', side: 'opponent', amount: 40, state: 'b' },
    { type: 'faint', side: 'opponent', state: 'c' },
    { type: 'effectiveness', side: 'player', effectiveness: 0, state: 'c' },
  ];
  const shown = runInClient('return client.arrange(input);', events, 'cues.js');
  expect(shown.map(({ type, state }) => type + state)).toEqual(['movea', 'damageb', 'effectivenessb', 'criticalb', 'faintc', 'effectivenessc']);
  expect(shown[1]).toMatchObject({ critical: true, effectiveness: 2 });
});

test('the effects know who a move is for and whether it lands', () => {
  const cues = (events, move) => runInClient(`
    const list = client.arrange(input.events);
    return list.map((_, index) => client.cueFor(list, index, () => input.move));`, { events, move }, 'cues.js');
  const attack = { type: 'fire', category: 'special', power: 120 };
  const state = { opponent: { active: 0, team: [{ maxHp: 100 }] } };
  const [move, hit, banner] = cues([{ type: 'move', side: 'player' }, { type: 'effectiveness', side: 'opponent', effectiveness: 4 }, { type: 'damage', side: 'opponent', amount: 80, state }], attack);
  expect(move).toMatchObject({ kind: 'special', element: 'fire', side: 'player', target: 'opponent', lands: true, big: true });
  expect(hit).toMatchObject({ kind: 'hit', side: 'opponent', element: 'fire' });
  expect(hit.strength).toBeGreaterThan(2);
  expect(banner).toMatchObject({ kind: 'banner', tone: 'great' });
  expect(cues([{ type: 'move', side: 'opponent' }, { type: 'miss', side: 'player' }], attack)[0]).toMatchObject({ target: 'player', lands: false });
  expect(cues([{ type: 'move', side: 'player' }, { type: 'guard', side: 'opponent' }], attack)[0].lands).toBe(false);
  const plain = { type: 'normal', category: 'status', power: 0 };
  expect(cues([{ type: 'move', side: 'player' }, { type: 'stat', side: 'player', stages: 2 }], plain)[0].target).toBe('player');
  expect(cues([{ type: 'move', side: 'player' }, { type: 'status', side: 'opponent', status: 'par' }], plain).map(({ kind, target }) => target ?? kind)).toEqual(['opponent', 'ailment']);
  // Haze resets everyone at once.
  expect(cues([{ type: 'stat', side: null }], plain)[0].kind).toBeNull();
  // The damage of a burn isn't the move's.
  expect(cues([{ type: 'move', side: 'player' }, { type: 'damage', side: 'opponent', amount: 6, indirect: true }], plain)[1].kind).toBe('hurt');
});

test('every bar of the music is full and can be played', () => {
  const faults = runInClient(`
    const faults = [];
    for (const [name, track] of Object.entries(client.TRACKS)) {
      track.bars.forEach(({ melody }, index) => {
        const steps = melody.split(' ').reduce((sum, word) => sum + Number(word.split('.')[1]), 0);
        if (steps !== 16) faults.push([name, index + 1, steps]);
      });
      // Once more round, to see that a tune goes on after its last bar.
      for (let step = 0; step < track.bars.length * 32; step += 1) {
        for (const { part, note, length } of client.notesAt(track, step)) {
          if (note !== undefined && !(note >= 28 && note <= 96 && length > 0)) faults.push([name, step, part, note]);
        }
      }
    }
    return faults;`, null, '../audio/tracks.js');
  expect(faults).toEqual([]);
});

test('the band can play every note, and lets go of all of them', () => {
  const { patterns, faults, left, played } = runInClient(`
    return Promise.all(input.map((file) => import(file))).then(([{ TRACKS, notesAt }, { default: Band }, { Samples }, { DRUMS, SHAPES }]) => {
      const faults = new Set();
      const sources = [];
      // What Web Audio would refuse, or play as silence, is written down as a fault.
      const parameter = (kind) => {
        const check = (method, least) => (value, at, time = 0) => {
          if (!(Number.isFinite(value) && value > least && at >= 0 && time >= 0)) faults.add([now, kind, method, value, at].join(' '));
        };
        return { setValueAtTime: check('set', -Infinity), linearRampToValueAtTime: check('line', -Infinity), exponentialRampToValueAtTime: check('curve', 0), setTargetAtTime: check('target', -Infinity) };
      };
      const node = (kind) => () => {
        const made = { kind, connect: (other) => { if (!other) faults.add(now + ' ' + kind + ' goes nowhere'); return other; }, disconnect() {} };
        for (const name of ['gain', 'frequency', 'detune', 'Q', 'pan', 'delayTime', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release']) made[name] = parameter(kind);
        made.start = (at = 0, offset = 0) => { if (!(at >= 0 && offset >= 0)) faults.add(now + ' starts at ' + at); sources.push(made); };
        made.stop = (at) => { made.until = at; };
        return made;
      };
      const buffer = (channels, length, rate) => {
        const data = Array.from({ length: channels }, () => new Float32Array(length));
        return { duration: length / rate, getChannelData: (channel) => data[channel] };
      };
      const context = { sampleRate: 8000, currentTime: 0, length: 0, createBuffer: buffer };
      for (const kind of ['Gain', 'Oscillator', 'BiquadFilter', 'WaveShaper', 'Convolver', 'Delay', 'DynamicsCompressor', 'StereoPanner', 'BufferSource']) context['create' + kind] = node(kind);
      let now = '';
      const samples = new Samples(context);
      let left = 0;
      for (const [name, track] of Object.entries(TRACKS)) {
        const band = new Band(context, samples, track);
        const step = 15 / track.tempo;
        for (let at = 0; at < track.bars.length * 16; at += 1) {
          for (const note of notesAt(track, at)) { now = name + ' ' + at + ' ' + note.part; band.play(note, at * step, step); }
        }
        sources.forEach((source) => source.onended?.());
        left += band.sources;
      }
      for (const [key, { buffer: made = {} }] of samples.kept) if (made.getChannelData && !made.getChannelData(0).every(Number.isFinite)) faults.add(key);
      const written = [...Object.values(DRUMS).flatMap(Object.values).flat(), ...Object.values(SHAPES), ...Object.values(TRACKS).flatMap((track) => [track, ...track.bars]).flatMap(({ guitar, stab }) => [guitar ?? [], stab?.[1] ?? []].flat())];
      return { patterns: written.filter((pattern) => pattern.length !== 16), faults: [...faults].slice(0, 5), left, played: sources.length > 10000 };
    });`, ['audio/tracks.js', 'audio/band.js', 'audio/samples.js', 'audio/grooves.js'].map(url), 'stages.js');
  expect({ patterns, faults, left, played }).toEqual({ patterns: [], faults: [], left: 0, played: true });
});

test('every place and occasion has a tune of its own, long enough not to tire', () => {
  const { short, same, homeless, tunes, occasions } = runInClient(`
    const { STAGES } = client;
    return Promise.all([import(input.tracks), import(input.tunes)]).then(([{ TRACKS }, { TUNES, occasionOf, tuneFor }]) => {
      const seconds = ({ bars, tempo }) => (bars.length * 16 * 60) / tempo / 4;
      const names = TUNES.map(({ id }) => id);
      const melodies = names.map((name) => TRACKS[name].bars.map(({ melody }) => melody).join());
      const wins = (player, opponent) => ({ player, opponent });
      return {
        // The last Pokémon of a side is hardly there for a minute.
        short: names.filter((name) => name !== 'lastStand' && seconds(TRACKS[name]) < 60),
        same: melodies.length - new Set(melodies).size,
        homeless: STAGES.filter(({ id }) => !TRACKS[id]),
        tunes: [
          { stage: 'snow' }, { stage: 'snow', wins: wins(1, 0) }, { stage: 'snow', occasion: 'challenge' }, { stage: 'snow', occasion: 'cage', tight: true }, { stage: 'snow', wins: wins(1, 1), tight: true },
        ].map(tuneFor),
        occasions: [
          { stage: 'snow' }, { challenge: true }, { challenge: true, won: 4 }, { challenge: true, won: 5 }, { hunt: true, won: 5 }, { hunt: true, won: 6 },
          { monsters: true, invite: {} }, { invite: {} }, { daily: '2026-12-31' },
        ].map(occasionOf),
      };
    });`, { tracks: url('audio/tracks.js'), tunes: url('audio/tunes.js') }, 'stages.js');
  expect([short, same, homeless]).toEqual([[], 0, []]);
  expect(tunes).toEqual(['snow', 'snow', 'challenge', 'lastStand', 'decider']);
  expect(occasions).toEqual([null, 'challenge', 'challenge', 'streak', 'challenge', 'prowl', 'cage', 'letter', 'luck']);
});

test('every cue that is drawn has a sound', () => {
  const { types, silent } = runInClient(`
    const kinds = ['hurt', 'faint', 'mega', 'switch', 'form', 'heal', 'raise', 'lower', 'guard', 'press', 'hurry'];
    const cues = [...kinds.map((kind) => ({ kind })), { kind: 'tera', element: 'fire' }, { kind: 'hit', strength: 3, effectiveness: 2 }, { kind: 'banner', tone: 'great' }, { kind: 'ailment', status: 'par' },
      ...input.flatMap((element) => ['physical', 'special', 'status'].map((kind) => ({ kind, element, lands: true })))];
    const fine = (layer) => layer.from > 0 && layer.to > 0 && layer.time > 0 && layer.gain > 0 && layer.at >= 0;
    return { types: input.length, silent: cues.filter((cue) => { const layers = client.soundsFor(cue); return !layers.length || !layers.every(fine); }) };`,
  [...new Set(Object.values(data.moves).map(({ type }) => type))], '../audio/effects.js');
  expect(types).toBe(18);
  expect(silent).toEqual([]);
});

test('a match takes place where it was asked to, or somewhere new each time', () => {
  const { ids, chosen, unknown, drawn } = runInClient(`
    const ids = client.STAGES.map(({ id }) => id);
    return { ids, chosen: ids.map((id) => client.drawStage(id, 'coastal')), unknown: client.stageImage('nowhere'),
      drawn: ids.map((last) => [0, 0.5, 0.999].map((roll) => client.drawStage('random', last, () => roll))) };`, null, 'stages.js');
  expect(chosen).toEqual(ids);
  expect(unknown).toBe('/battle/coastal-arena.webp');
  drawn.forEach((list, index) => { for (const id of list) { expect(ids).toContain(id); expect(id).not.toBe(ids[index]); } });
  for (const id of ids) expect(fs.existsSync(path.join(__dirname, `../../client/public/battle/${id}-arena.webp`))).toBe(true);
});

test('a team survives being written out as text and read back', () => {
  const result = runInClient(`
    const teams = [input, [], input.slice(0, 3)];
    const text = client.teamToText(data, input);
    const broken = client.readTeamText(data, 'ガブリアス @ ただのいし\\n特性: さめはだ\\n技: じしん / おどる');
    const odd = client.readTeamText(data, text.replace('ガブリアス', 'ｶﾞﾌﾞﾘｱｽ').replace(/技: [^\\n]+/, '技：じしん、ハイドロポンプ').replace(/努力値: [^\\n]+/, '努力値: 40-32-0-0-0-32').replaceAll('\\n', '\\r\\n'));
    return { text, back: client.readTeamText(data, text), all: client.readTeamText(data, client.teamsToText(data, teams)), broken, odd, empty: client.readTeamText(data, ' \\n '),
      wrong: client.readTeamText(data, 'ポリゴン2\\n技: トライアタック') };`, TEAM.map((member) => ({ ...member, points: Object.fromEntries(server.STATS.map((stat) => [stat, member.points[stat] ?? 0])) })), 'teamText.js');
  expect(result.text.split('\n').slice(0, 5)).toEqual(['ガブリアス @ いのちのたま', '特性: さめはだ', '性格: ようき', '努力値: 2-32-0-0-0-32', '技: じしん / ドラゴンクロー / つるぎのまい / まもる']);
  expect(checkTeam(result.back.teams[0].team).errors).toBeUndefined();
  expect(result.back).toMatchObject({ changes: [], teams: [{ slot: null, team: TEAM.map(({ species, item, moves }) => ({ species, item, moves })) }] });
  expect(result.all.teams.map(({ slot, team }) => [slot, team.length])).toEqual([[0, 6], [2, 3]]);
  expect(result.broken.errors).toEqual([expect.stringContaining('ただのいし'), expect.stringContaining('おどる')]);
  expect(result.odd.teams[0].team[0].moves).toEqual(['earthquake']);
  expect(result.odd.changes).toEqual(['ガブリアスのハイドロポンプ', 'ガブリアスの努力値の一部']);
  expect(result.empty.errors).toHaveLength(1);
  expect(result.wrong.errors[0]).toContain('ポリゴン2');
});

test('the styles of a match are the same on both sides', () => {
  const styles = runInClient('return client.STYLES;', null, 'styles.js');
  expect(Object.fromEntries(styles.map(({ id, places, picks, min }) => [id, { places, picks, min }]))).toEqual(server.STYLES);
});

test('in double battles a Pokémon starts with what is usual there', () => {
  const doubles = require('../../src/champions/data-doubles.json');
  const got = runInClient('const next = client.withDoubles(data, input); return { set: next.species.incineroar?.set, before: data.species.incineroar?.set, same: next.species.incineroar?.moves.length === data.species.incineroar?.moves.length, known: next.rank.every((id) => next.species[id]), first: next.rank[0] };', doubles, 'styles.js');
  expect(got).toMatchObject({ set: doubles.sets.incineroar, same: true, known: true });
  expect(got.set).not.toEqual(got.before);
  expect(doubles.rank).toContain(got.first);
});

test('a hit in a double battle is drawn where it lands', () => {
  const event = (type, side, position, extra) => ({ type, side, position, text: '', ...extra });
  const events = [
    event('move', 'player', 1, { move: 'rockslide', targets: [{ side: 'opponent', position: 0 }, { side: 'opponent', position: 1 }] }),
    event('miss', 'opponent', 0), event('damage', 'opponent', 1, { damage: 20, state: { opponent: { active: 0, actives: [0, 1], team: [{ hp: 100, maxHp: 100 }, { hp: 80, maxHp: 100 }] } } }),
  ];
  const cue = runInClient(`return client.cueFor(input, 0, () => ({ type: 'rock', category: 'physical', power: 75 }));`, events, 'cues.js');
  expect(cue).toMatchObject({ kind: 'physical', side: 'player', position: 1, lands: true, targets: events[0].targets });
});

test('in a challenge those who came out can join the team, without breaking its rules', () => {
  const last = playOut(begin(), seededRandom(7)).at(-1);
  const seen = last.view.opponent.team.flatMap(({ seen: out }, index) => (out ? TEAM[index].species : []));
  const got = runInClient(`
    const beaten = client.beatenIn(data, input.last);
    const team = input.team;
    const same = beaten.map((member) => team.map((_, place) => client.canJoin(data, team, member, place)));
    const other = { species: 'venusaur', item: team[0].item, ability: 'overgrow', nature: 'modest', points: {}, moves: ['gigadrain', 'sludgebomb', 'protect', 'synthesis'] };
    return { beaten: beaten.map(({ species, item }) => [species, item]), same, joined: client.recruit(data, team, other, 1), kept: client.recruit(data, team, other, 0) };`, { last, team: TEAM }, 'challenge.js');
  expect(got.beaten).toEqual(TEAM.filter(({ species }) => seen.includes(species)).map(({ species, item }) => [species, item]));
  got.same.forEach((places, index) => expect(places.map((free, place) => free === (TEAM[place].species === got.beaten[index][0]))).toEqual(TEAM.map(() => true)));
  expect(got.joined.map(({ species }) => species)).toEqual(TEAM.map(({ species }, place) => (place === 1 ? 'venusaur' : species)));
  expect(new Set(got.joined.map(({ item }) => item)).size).toBe(6);
  expect(got.kept[0].item).toBe(TEAM[0].item);
  expect(checkTeam(got.joined).errors).toBeFalsy();
});

test('a series counts the wins and remembers only what really belongs to the opponent', () => {
  const last = playOut(begin(), seededRandom(7)).at(-1);
  const end = (winner, change = (member) => member) => ({ ...last, events: [], result: { ...last.result, winner }, view: { ...last.view, opponent: { ...last.view.opponent, team: last.view.opponent.team.map(change) } } });
  const seen = last.view.opponent.team.flatMap(({ seen: out }, index) => (out ? [index] : []));
  const hidden = (member) => ({ ...member, item: null, lostItem: null, ability: null, moves: [], tera: null });
  const got = runInClient(`
    const one = client.afterGame(client.newSeries(), input.won);
    const two = client.afterGame(one, input.drawn);
    const three = client.afterGame(two, input.lost);
    const four = client.afterGame(three, input.lost);
    return { one, two, three, four, counts: [one, two, three, four].map(client.countOf), winners: [one, two, three, four].map(client.seriesWinner), swapped: client.afterGame(client.newSeries(), input.swapped) };`,
  { won: end('player'), drawn: end('draw', hidden), lost: end('opponent', hidden), swapped: end('player', (member) => ({ ...hidden(member), item: 'pokeball', ability: 'wonderguard', moves: ['splash'] })) }, 'series.js');
  expect(got.counts).toEqual(['1勝0敗', '1勝0敗', '1勝1敗', '1勝2敗']);
  expect(got.winners).toEqual([null, null, null, 'opponent']);
  expect(got.one.team.map(({ species }) => species)).toEqual(TEAM.map(({ species }) => species));
  expect(Object.keys(got.one.known).map(Number)).toEqual(seen);
  for (const index of seen) {
    const { item, ability, moves } = got.one.known[index];
    expect([null, TEAM[index].item]).toContain(item);
    expect([null, TEAM[index].ability]).toContain(ability);
    expect(TEAM[index].moves).toEqual(expect.arrayContaining(moves));
    // An item, ability or move that came from somewhere else during the match isn't part of the set.
    expect(got.swapped.known[index]).toEqual({ item: null, ability: null, moves: [], tera: null });
  }
  expect(seen.some((index) => got.one.known[index].moves.length > 0)).toBe(true);
  // What one game showed isn't lost when the next one shows less.
  expect(got.four.known).toEqual(got.one.known);

  // An item and an ability can be shown in the middle of a game and be gone by its end. Moves under
  // another name, and a Pokémon that only seemed to come out, are put right once a disguise breaks.
  const [place] = seen;
  const other = TEAM.findIndex((_, index) => !seen.includes(index));
  const team = TEAM.map((set, index) => (index === place ? { ...set, tera: 'fire' } : set));
  const battleId = Buffer.from(JSON.stringify({ opponent: team })).toString('base64url');
  const at = (change) => end('player', (member, index) => ({ ...hidden(member), ...change(index) })).view;
  const over = at((index) => index === place && { tera: 'fire' });
  const later = runInClient(`
    const during = client.watchGame(client.newSeries(), input.turn);
    return { during, after: client.afterGame(during, input.over) };`, {
    turn: { battleId, view: over, events: [{ state: at((index) => ({ [place]: { item: TEAM[place].item, ability: TEAM[place].ability, moves: TEAM[place].moves }, [other]: { seen: true, moves: TEAM[other].moves } }[index])) }, { state: null }] },
    over: { battleId, view: over, events: [], result: { winner: 'player' } },
  }, 'series.js');
  expect(later.during.known).toEqual({});
  expect(later.after.known[place]).toEqual({ item: TEAM[place].item, ability: TEAM[place].ability, moves: [], tera: 'fire' });
  expect(later.after.known[other]).toBeUndefined();
  expect(later.after.shown).toBeUndefined();
});

test('test games are added up for the team, its members and the opponents', () => {
  const game = (winner, picks, opponents) => ({ winner, picks, opponents });
  const games = [game('player', [0, 1, 2], ['gengar']), game('opponent', [0, 1, 3], ['gengar', 'snorlax']), game('opponent', [0, 2, 3], ['gengar']), game('draw', [0, 1, 2], [])];
  const got = runInClient('return client.summarize(input, 4);', games, 'trials.js');
  expect(got).toMatchObject({ games: 4, wins: 1, share: 0.25, hard: [{ species: 'gengar', met: 3, lost: 2 }] });
  expect(got.members.map(({ picked, wins }) => [picked, wins])).toEqual([[4, 1], [3, 1], [3, 1], [2, 0]]);
  expect(got.low).toBeLessThan(0.25);
  expect(got.high).toBeGreaterThan(0.25);
});

test('the type chart of the client is the one of the battle', () => {
  const { typeMultiplier } = require('../../src/champions/matchup');
  const chart = runInClient('return client.TYPES.map((attack) => [attack, client.TYPES.map((type) => client.multiplier(attack, [type]))]);', null, 'typeChart.js');
  expect(chart).toHaveLength(18);
  const types = chart.map(([type]) => type);
  const title = (type) => type[0].toUpperCase() + type.slice(1);
  for (const [attack, values] of chart) expect([attack, values]).toEqual([attack, types.map((type) => typeMultiplier(title(attack), [title(type)]))]);
});

test('the Pokémon used most are the ones of the ranking', () => {
  const { RANKING } = require('../../src/champions/usage');
  expect(data.usage).toEqual(RANKING.slice(0, 60).map(({ species }) => species));
  expect(data.usage.every((id) => data.species[id])).toBe(true);
});

test('the diagnosis counts abilities, and the speed line puts the team in its place', () => {
  const got = runInClient('return { found: client.diagnose(data, input), line: client.speedLine(data, input, { count: 60 }), wind: client.speedLine(data, input, { count: 1, tailwind: true }) };', TEAM, 'diagnosis.js');
  const of = (type) => got.found.defence.find((entry) => entry.type === type);
  // Snorlax with あついしぼう takes half from ice, Lucario and Milotic resist it by type.
  expect(of('ice')).toMatchObject({ weak: 1, strong: 3 });
  expect(of('ground')).toMatchObject({ weak: 2 });
  expect(got.found.quick).toEqual([{ ja: 'ルカリオ', move: 'しんそく' }]);
  expect(got.line.map(({ speed }) => speed)).toEqual([...got.line.map(({ speed }) => speed)].sort((a, b) => b - a));
  const [chomp, windy] = [got.line, got.wind].map((line) => line.find(({ own, id }) => own && id === 'garchomp').speed);
  expect(chomp).toBe(169);
  expect(windy).toBe(338);
});
