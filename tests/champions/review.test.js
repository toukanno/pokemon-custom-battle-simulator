const { routeApi } = require('../../src/battleApi');
const { reviewMatch, startMatch } = require('../../src/champions/match');
const { TEAM, begin, act, playOut, seededRandom } = require('./helpers');

const shown = ({ events, view, options, clock, result }) => JSON.parse(JSON.stringify({ events, view, options, clock, result }));

test('a finished match is shown again just as it was played', () => {
  const played = playOut(begin(), seededRandom(7));
  const { battleId } = played.at(-1);
  expect(played.at(-1).result).toBeTruthy();
  played.forEach((response, index) => {
    const again = reviewMatch({ battleId, step: index + 1 });
    expect(again.total).toBe(played.length);
    expect(shown(again)).toEqual(shown(response));
  });
});

test('it can be played on from any scene', () => {
  const played = playOut(begin(), seededRandom(8));
  const scene = reviewMatch({ battleId: played.at(-1).battleId, step: 2 });
  expect(scene.battleId).toBe(played[1].battleId);
  const { options } = scene;
  const next = act(scene, options.type === 'switch' ? { type: 'switch', index: options.switches[0] } : { type: 'move', move: options.moves.find(({ disabled }) => !disabled).id });
  expect(next.revision).toBe(3);
});

test('the scene of giving up can be played on from', () => {
  const given = act(begin(), { type: 'forfeit' });
  expect(given.result.reason).toBe('forfeit');
  expect(reviewMatch({ battleId: given.battleId, step: 1 })).toMatchObject({ result: null, total: 1, options: { type: 'move' } });
});

test('nothing but the steps that were played can be asked for', () => {
  const { battleId } = begin();
  const review = (body) => routeApi('POST', '/api/champions/review', body).statusCode;
  expect(review({ battleId, step: 1 })).toBe(200);
  for (const step of [0, 2, 1.5, '1', undefined]) expect(review({ battleId, step })).toBe(400);
  expect(review({ battleId: 'x', step: 1 })).toBe(400);
  expect(review({ battleId: startMatch({ team: TEAM }).battleId, step: 1 })).toBe(400);
});
