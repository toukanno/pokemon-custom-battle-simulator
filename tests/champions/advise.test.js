const { advise } = require('../../src/champions/advise');
const { startMatch, playTurn } = require('../../src/champions/match');
const { createRandomTeam } = require('../../src/champions/team');
const { TEAM, begin, act, seededRandom } = require('./helpers');

test('in a single battle the advice can be followed to the end', () => {
  let match = begin();
  for (let turn = 0; turn < 60 && !match.result; turn += 1) {
    const { actions } = advise({ battleId: match.battleId }, () => 0.5);
    expect(actions).toHaveLength(1);
    match = act(match, actions[0]);
  }
  expect(match.result).toBeTruthy();
});

test('in a double battle there is advice for both places', () => {
  const random = seededRandom(9);
  const started = startMatch({ team: createRandomTeam(random, 1, 'all', 'doubles'), pool: 'all', style: 'doubles' });
  let match = playTurn({ battleId: started.battleId, action: { type: 'select', order: [0, 1, 2, 3], ms: 0 } });
  for (let turn = 0; turn < 60 && !match.result; turn += 1) {
    const { actions } = advise({ battleId: match.battleId }, random);
    expect(actions).toHaveLength(2);
    match = act(match, { type: 'pair', actions });
  }
  expect(match.result).toBeTruthy();
});

test('there is none before the match has begun', () => {
  expect(() => advise({ battleId: startMatch({ team: TEAM }).battleId })).toThrow();
  expect(() => advise({ battleId: 'x' })).toThrow();
});
