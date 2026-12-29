const { routeApi } = require('../../src/battleApi');
const { reviewMatch, decode } = require('../../src/champions/match');
const { createRandomTeam } = require('../../src/champions/team');
const { TEAM, seededRandom } = require('./helpers');

const trial = (body) => routeApi('POST', '/api/champions/trial', body);

test.each([['champions', 'singles', 3], ['all', 'doubles', 4]])('a team of %s in %s is played by the CPU, and its defeats can be watched', (pool, style, picks) => {
  const team = createRandomTeam(seededRandom(3), 1, pool, style);
  const { statusCode, payload: { games } } = trial({ team, pool, style, games: 12 });
  expect(statusCode).toBe(200);
  expect(games).toHaveLength(12);
  for (const game of games) {
    expect(['player', 'opponent', 'draw']).toContain(game.winner);
    expect(new Set(game.picks).size).toBe(picks);
    expect(game.opponents).toHaveLength(picks);
  }
  const lost = games.filter(({ battleId }) => battleId);
  expect(lost.length).toBeLessThanOrEqual(2);
  for (const { battleId } of lost) {
    const step = decode(battleId).turns.length;
    expect(reviewMatch({ battleId, step }).result).toMatchObject({ winner: 'opponent' });
    expect(reviewMatch({ battleId, step: 2 }).result).toBeNull();
  }
});

test('only a legal team and a reasonable number of games are played', () => {
  for (const body of [{ team: TEAM.slice(0, 2) }, { team: TEAM, games: 26 }, { team: TEAM, games: 0 }, { team: TEAM, pool: 'x' }, { team: TEAM, style: 'x' }]) expect(trial(body).statusCode).toBe(400);
});
