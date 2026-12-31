import { DEFAULT_POOL, mergeData } from './pools.js';
import { DEFAULT_STYLE, withDoubles } from './styles.js';

// A turn takes the server a fraction of a second; the rest is a slow start or network.
const PATIENCE = 15_000;

async function post(path, payload) {
  let response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(PATIENCE),
    });
    if (response.ok) return await response.json();
  } catch (failure) {
    throw new Error(failure.name === 'TimeoutError' ? 'サーバーから返事がありません。もう一度お試しください。'
      : '通信できませんでした。接続を確かめて、もう一度お試しください。', { cause: failure });
  }
  if (response.status === 429) throw new Error('時間をおいてもう一度お試しください。');
  const body = response.status < 500 ? await response.json().catch(() => null) : null;
  throw Object.assign(new Error(body?.error ?? '対戦データを取得できませんでした。もう一度お試しください。'), { details: body?.details });
}

const loaded = {};

/** Every Pokémon, move, ability and item of a pool, loaded once. The bigger one only when somebody wants it. */
export async function loadData(pool = DEFAULT_POOL, style = DEFAULT_STYLE) {
  loaded[DEFAULT_POOL] ??= (await import('../../../src/champions/data.json')).default;
  if (pool !== DEFAULT_POOL && !loaded[pool]) {
    const [extra, originals] = await Promise.all([import('../../../src/champions/data-all.json'), import('../../../src/champions/originals.json')]);
    loaded[pool] = mergeData(loaded[DEFAULT_POOL], extra.default, originals.default);
  }
  if (style === DEFAULT_STYLE) return loaded[pool];
  return loaded[`${pool}-${style}`] ??= withDoubles(loaded[pool], (await import('../../../src/champions/data-doubles.json')).default);
}

/** With `monsters`, two of its Pokémon are as strong as those of バケモノ解禁戦. */
export const fetchRandomTeam = async (pool, style, without, monsters = false) => (await post('/api/champions/random-team', { pool, style, without, monsters })).team;
/** Fails with the reason if a team can't be played with. */
export const checkTeam = (team, pool, style) => post('/api/champions/check-team', { team, pool, style });
/** Without `opponentTeam` the CPU gets a team of its own. */
export const startMatch = (team, { difficulty, pool, style, without, monsters = false, opponentTeam }) => post('/api/champions/start', { team, difficulty, pool, style, without, monsters, opponentTeam });
/** The match of the day, the same for everybody: { date, team, match }. */
export const startDaily = () => post('/api/champions/daily', {});
/** The hunter of 捕食モード in its first shape, with two borrowed Pokémon. */
export const startHunt = async (species) => (await post('/api/champions/hunt/start', { species })).team;
/** The match that follows after so many wins. */
export const meetPrey = (team, wins) => post('/api/champions/hunt/next', { team, wins });
/** A match after its first `step` decisions, and what the last of them led to. */
export const fetchReview = (battleId, step) => post('/api/champions/review', { battleId, step });
/** The steps of one finished match, each fetched while the one before it is shown. */
export function stepsOf(battleId, total) {
  const fetched = new Map();
  const fetch = (step) => {
    if (!fetched.has(step)) {
      const response = fetchReview(battleId, step);
      fetched.set(step, response);
      // A failed one is asked for again the next time.
      response.catch(() => fetched.delete(step));
    }
    return fetched.get(step);
  };
  return (step) => {
    const response = fetch(step);
    if (step < total) response.then(() => fetch(step + 1).catch(() => {}), () => {});
    return response;
  };
}
/** Lets the CPU play a team against others, itself on both sides. */
export const fetchTrials = async (team, { pool, style, without, games }) => (await post('/api/champions/trial', { team, pool, style, without, games })).games;
/** What the CPU would do in the player's place, one action for each place of the field. */
export const fetchAdvice = async (battleId) => (await post('/api/champions/advise', { battleId })).actions;
/** Scenes with one clearly best choice, found by scripts/find-scenes.js. */
export const loadScenes = async () => (await import('../../../src/champions/scenes.json')).default;

/** The same for two people at one screen. The answers hold what each of them may see. */
export const startShared = async (team, { pool, style, without, opponentTeam }) => (await post('/api/champions/shared/start', { team, pool, style, without, opponentTeam })).seats;
export const playShared = async (battleId, actions) => (await post('/api/champions/shared/turn', { battleId, actions })).seats;
export const playTurn = (battleId, action) => post('/api/champions/turn', { battleId, action });
