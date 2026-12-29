const { startMatch, playTurn, MatchError } = require('./champions/match');
const { createRandomTeam } = require('./champions/team');

const ROUTES = {
  'GET /api/health': () => ({ ok: true }),
  'POST /api/champions/random-team': () => ({ team: createRandomTeam() }),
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
