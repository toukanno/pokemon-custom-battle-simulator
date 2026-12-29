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

/** Every Pokémon, move, ability and item of the regulation, loaded once. */
export async function loadData() {
  return (await import('../../../src/champions/data.json')).default;
}

export const fetchRandomTeam = async () => (await post('/api/champions/random-team', {})).team;
export const startMatch = (team, difficulty) => post('/api/champions/start', { team, difficulty });
export const playTurn = (battleId, action) => post('/api/champions/turn', { battleId, action });
