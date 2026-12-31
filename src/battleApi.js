const { startMatch, playTurn, reviewMatch, checkMonsters, MatchError } = require('./champions/match');
const { advise } = require('./champions/advise');
const { startDaily } = require('./champions/daily');
const { startHunt, meetPrey } = require('./champions/hunt');
const { createMonsterTeam } = require('./champions/monsters');
const { startShared, playShared } = require('./champions/shared');
const { playTrials } = require('./champions/trial');
const { DEFAULT_POOL, areKinds, isPool } = require('./champions/catalog');
const { DEFAULT_STYLE, createRandomTeam, isStyle } = require('./champions/team');

const ROUTES = {
  'GET /api/health': () => ({ ok: true }),
  'POST /api/champions/random-team': ({ pool = DEFAULT_POOL, style = DEFAULT_STYLE, without = [], monsters = false }) => {
    if (!isPool(pool)) throw new MatchError(400, '使えるポケモンの選び方が正しくありません。');
    if (!isStyle(style)) throw new MatchError(400, '対戦の形式が正しくありません。');
    if (!areKinds(without)) throw new MatchError(400, '使わないポケモンの分類が正しくありません。');
    checkMonsters(monsters, pool, without);
    return { team: monsters ? createMonsterTeam(Math.random, 1, style, without) : createRandomTeam(Math.random, 1, pool, style, without) };
  },
  'POST /api/champions/start': (body) => startMatch(body),
  'POST /api/champions/daily': (body) => startDaily(body),
  'POST /api/champions/hunt/start': (body) => startHunt(body),
  'POST /api/champions/hunt/next': (body) => meetPrey(body),
  'POST /api/champions/turn': playTurn,
  'POST /api/champions/review': reviewMatch,
  'POST /api/champions/trial': playTrials,
  'POST /api/champions/shared/start': startShared,
  'POST /api/champions/shared/turn': playShared,
  'POST /api/champions/advise': (body) => advise(body),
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
