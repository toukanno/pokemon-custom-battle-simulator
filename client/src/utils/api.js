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
  if (pool !== DEFAULT_POOL) loaded[pool] ??= mergeData(loaded[DEFAULT_POOL], (await import('../../../src/champions/data-all.json')).default);
  if (style === DEFAULT_STYLE) return loaded[pool];
  return loaded[`${pool}-${style}`] ??= withDoubles(loaded[pool], (await import('../../../src/champions/data-doubles.json')).default);
}

export const fetchRandomTeam = async (pool, style) => (await post('/api/champions/random-team', { pool, style })).team;
/** Without `opponentTeam` the CPU gets a team of its own. */
export const startMatch = (team, { difficulty, pool, style, opponentTeam }) => post('/api/champions/start', { team, difficulty, pool, style, opponentTeam });
export const playTurn = (battleId, action) => post('/api/champions/turn', { battleId, action });
