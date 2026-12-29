const { startShared, playShared } = require('../../src/champions/shared');
const { reviewMatch } = require('../../src/champions/match');
const { createRandomTeam } = require('../../src/champions/team');
const { TEAM, seededRandom } = require('./helpers');

const other = { player: 'opponent', opponent: 'player', draw: 'draw' };
const wrong = (run) => { try { run(); } catch (error) { return error; } return null; };

/** Any allowed action for a seat, or nothing when it has none to make. */
function anything({ options }, random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  if (!options) return undefined;
  if (options.type === 'select') return { type: 'select', order: Array.from({ length: options.count }, (_, index) => index) };
  const one = (slot, taken = new Set(), mega = true) => {
    const free = slot.switches.filter((index) => !taken.has(index));
    if (!slot.moves) return free.length ? { type: 'switch', index: pick(free) } : null;
    const move = pick(slot.moves.filter(({ disabled }) => !disabled));
    return { type: 'move', move: move.id, mega: mega && slot.canMega, target: move.aimed ? pick(move.places) : undefined };
  };
  if (!options.slots) return one(options);
  const taken = new Set();
  let mega = true;
  return { type: 'pair', actions: options.slots.map((slot) => {
    const action = slot && one(slot, taken, mega);
    if (action?.type === 'switch') taken.add(action.index);
    if (action?.mega) mega = false;
    return action;
  }) };
}

test.each([['champions', 'singles', 11], ['all', 'doubles', 12]])('two people play a match of %s in %s to its end', (pool, style, seed) => {
  const random = seededRandom(seed);
  const [team, opponentTeam] = [0, 1].map(() => createRandomTeam(random, 1, pool, style));
  let { seats } = startShared({ team, opponentTeam, pool, style });
  for (let turn = 0; turn < 200 && !seats[0].result; turn += 1) {
    expect(seats[0].battleId).toBe(seats[1].battleId);
    ({ seats } = playShared({ battleId: seats[0].battleId, actions: seats.map((seat) => anything(seat, random)) }));
    expect(seats[0].view.turn).toBe(seats[1].view.turn);
  }
  expect(seats[0].result).toBeTruthy();
  expect(seats[1].result.winner).toBe(other[seats[0].result.winner]);
  // It can be watched afterwards like any other.
  expect(reviewMatch({ battleId: seats[0].battleId, step: seats[0].revision }).result).toEqual(seats[0].result);
});

test('each sees their own team, and of the other one only what has come out', () => {
  const { seats } = startShared({ team: TEAM, opponentTeam: [...TEAM].reverse() });
  const next = playShared({ battleId: seats[0].battleId, actions: [{ type: 'select', order: [0, 1, 2] }, { type: 'select', order: [0, 1, 2] }] }).seats;
  expect(next.map(({ view }) => view.player.team[0].species)).toEqual(['garchomp', 'milotic']);
  expect(next.map(({ view }) => view.opponent.team.filter(({ seen }) => seen).map(({ species }) => species))).toEqual([['milotic'], ['garchomp']]);
  for (const { view } of next) for (const foe of view.opponent.team) expect(foe).toMatchObject({ moves: [], item: null });
  expect(next[0].events.some(({ text }) => text.includes('ガブリアス、出番だ'))).toBe(true);
  expect(next[1].events.some(({ text }) => text.includes('ミロカロス、出番だ'))).toBe(true);
});

test('it says whose action was wrong, and who gave up', () => {
  const { seats } = startShared({ team: TEAM, opponentTeam: TEAM });
  const { battleId } = playShared({ battleId: seats[0].battleId, actions: [0, 1].map(() => ({ type: 'select', order: [0, 1, 2] })) }).seats[0];
  const good = { type: 'move', move: 'protect' };
  expect(wrong(() => playShared({ battleId, actions: [good, { type: 'move', move: 'surf' }] }))).toMatchObject({ statusCode: 400, details: { seat: 1 } });
  expect(wrong(() => playShared({ battleId, actions: [undefined, good] }))).toMatchObject({ statusCode: 400, details: { seat: 0 } });
  expect(playShared({ battleId, actions: [undefined, { type: 'forfeit' }] }).seats.map(({ result }) => result.winner)).toEqual(['player', 'opponent']);
  expect(wrong(() => startShared({ team: TEAM }))).toMatchObject({ statusCode: 400 });
});
