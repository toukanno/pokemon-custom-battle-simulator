async function get(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('データを取得できませんでした。');
  return response.json();
}

async function post(path, payload, signal) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error('時間をおいてもう一度お試しください。');
    throw new Error('対戦データを取得できませんでした。もう一度お試しください。');
  }
  return response.json();
}

export async function fetchPokedex() {
  return (await get('/api/pokedex')).pokemon;
}

export async function fetchMoves() {
  return (await get('/api/moves')).moves;
}

export function startBattle(playerTeam, opponentTeam, difficulty) {
  return post('/api/battle/start', { playerTeam, opponentTeam, difficulty });
}

export function advanceBattle(battleId, playerAction, signal) {
  return post('/api/battle/turn', { battleId, playerAction }, signal);
}
