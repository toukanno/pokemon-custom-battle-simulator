const { startMatch, playTurn, MatchError } = require('./champions/match');
const { DEFAULT_POOL, isPool } = require('./champions/catalog');
const { DEFAULT_STYLE, createRandomTeam, isStyle } = require('./champions/team');

const ROUTES = {
  'GET /api/health': () => ({ ok: true }),
  'POST /api/champions/random-team': ({ pool = DEFAULT_POOL, style = DEFAULT_STYLE }) => {
    if (!isPool(pool)) throw new MatchError(400, '使えるポケモンの選び方が正しくありません。');
    if (!isStyle(style)) throw new MatchError(400, '対戦の形式が正しくありません。');
    return { team: createRandomTeam(Math.random, 1, pool, style) };
  },
  'POST /api/champions/start': startMatch,
  'POST /api/champions/turn': playTurn,
};

/** Answers an API request; both server.js and the Vercel function use it. */
function routeApi(method, path, input) {
  const key = `${method} ${path}`;
  const route = Object.hasOwn(ROUTES, key) ? ROUTES[key] : null;
  if (!route) return { statusCode: 404, payload: { error: 'Not found' } };
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  try {
    return { statusCode: 200, payload: route(body) };
  } catch (error) {
    if (!(error instanceof MatchError)) throw error;
    return { statusCode: error.statusCode, payload: { error: error.message, details: error.details } };
  }
}

module.exports = { routeApi };
