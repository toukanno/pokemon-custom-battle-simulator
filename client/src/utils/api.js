async function post(path, payload, signal) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error('時間をおいてもう一度お試しください。');
    const body = response.status < 500 ? await response.json().catch(() => null) : null;
    throw Object.assign(new Error(body?.error ?? '対戦データを取得できませんでした。もう一度お試しください。'), { status: response.status });
  }
  return response.json();
}

/** Every Pokémon, move, ability and item of the regulation, loaded once. */
export async function loadData() {
  return (await import('../../../src/champions/data.json')).default;
}

export const fetchRandomTeam = async () => (await post('/api/champions/random-team', {})).team;
export const startMatch = (team, difficulty) => post('/api/champions/start', { team, difficulty });
export const playTurn = (battleId, action, signal) => post('/api/champions/turn', { battleId, action }, signal);
