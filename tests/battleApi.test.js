const { routeApi } = require('../src/battleApi');

function startBattle(playerTeam, opponentTeam) {
  const result = routeApi('POST', '/api/battle/start', { playerTeam, opponentTeam });
  expect(result.statusCode).toBe(200);
  return result.payload;
}

function turn(battleId, playerAction) {
  return routeApi('POST', '/api/battle/turn', { battleId, playerAction });
}

test('battle turns retain damage and move PP, and replay the same request deterministically', () => {
  const initial = startBattle(
    [{ species: 'snorlax', moves: ['tackle'] }],
    [{ species: 'snorlax', moves: ['tackle'] }]
  );
  const action = { type: 'move', moveId: 'tackle' };
  const first = turn(initial.battleId, action);
  const second = turn(first.payload.battleId, action);

  expect(second.statusCode).toBe(200);
  expect(turn(first.payload.battleId, action)).toEqual(second);
  expect(second.payload.revision).toBe(2);
  expect(second.payload.battleState.turn).toBe(2);
  expect(second.payload.battleState.player1.hp).toBeLessThan(first.payload.battleState.player1.hp);
  expect(second.payload.battleState.player1.team[0].moves).toEqual([{ id: 'tackle', pp: 33, maxPp: 35 }]);
  expect(second.payload.events).toContainEqual(expect.objectContaining({
    type: 'damage',
    target: 'player1',
    state: expect.objectContaining({ turn: 2 }),
  }));
});

test('a forced replacement is a separate action and does not give the opponent a free attack', () => {
  const initial = startBattle(
    [{ species: 'magmar', moves: ['tackle'], level: 1 }, { species: 'venusaur', moves: ['leafBlade'] }],
    [{ species: 'blastoise', moves: ['surf'], level: 100 }]
  );
  const first = turn(initial.battleId, { type: 'move', moveId: 'tackle' }).payload;
  expect(first.battleState.player1.needsSwitch).toBe(true);
  expect(turn(first.battleId, { type: 'move', moveId: 'tackle' }).statusCode).toBe(400);

  const replacement = turn(first.battleId, { type: 'switch', pokemonIndex: 1 }).payload;
  expect(replacement.revision).toBe(2);
  expect(replacement.battleState.turn).toBe(1);
  expect(replacement.battleState.player1.needsSwitch).toBe(false);
  expect(replacement.battleState.player1.active).toBe('Venusaur');
  expect(replacement.battleState.player1.hp).toBe(replacement.battleState.player1.maxHp);
  expect(replacement.events.map(event => event.type)).toEqual(['switch']);
});

test('an opposing knockout automatically enters a reserve and forfeits end a match', () => {
  const initial = startBattle(
    [{ species: 'blastoise', moves: ['surf'], level: 100 }],
    [{ species: 'magmar', moves: ['tackle'], level: 1 }, { species: 'venusaur', moves: ['leafBlade'] }]
  );
  const first = turn(initial.battleId, { type: 'move', moveId: 'surf' }).payload;
  expect(first.battleState.player2.active).toBe('Venusaur');
  expect(first.events.map(event => event.type)).toContain('faint');
  expect(first.events[first.events.length - 1]).toMatchObject({ type: 'switch', side: 'player2' });

  const final = turn(first.battleId, { type: 'forfeit' }).payload;
  expect(final.battleState).toMatchObject({ isOver: true, winner: 'player2' });
  expect(final.events).toEqual([expect.objectContaining({ type: 'result', reason: 'forfeit' })]);
  expect(turn(final.battleId, { type: 'move', moveId: 'surf' }).statusCode).toBe(409);
});

test('the opponent switches to an attacker when its moves are ineffective', () => {
  const initial = startBattle(
    [{ species: 'gengar', moves: ['shadowBall'] }],
    [{ species: 'snorlax', moves: ['tackle'] }, { species: 'blastoise', moves: ['surf'] }]
  );
  const next = turn(initial.battleId, { type: 'move', moveId: 'shadowBall' }).payload;

  expect(next.battleState.player2.active).toBe('Blastoise');
  expect(next.events[1]).toMatchObject({ type: 'switch', side: 'player2' });
  expect(next.battleState.player2.hp).toBeLessThan(next.battleState.player2.maxHp);
});

describe('standalone turn simulation validates both actions', () => {
  const teams = {
    playerTeam: [{ species: 'snorlax', moves: ['tackle'] }, { species: 'pikachu', moves: ['quickAttack'] }],
    opponentTeam: [{ species: 'snorlax', moves: ['tackle'] }],
  };
  const simulate = (actions) => routeApi('POST', '/api/battle/simulate-turn', { ...teams, ...actions });

  test.each([
    { playerAction: { type: 'move', moveId: 'surf' } },
    { opponentAction: { type: 'move', moveId: 'missing' } },
    { playerAction: { type: 'switch', pokemonIndex: 999 } },
    { opponentAction: { type: 'switch', pokemonIndex: 0 } },
    { playerAction: { type: 'forfeit' } },
    { opponentAction: { type: 'bogus' } },
  ])('rejects an invalid action without simulating a turn (%j)', (actions) => {
    expect(simulate(actions)).toEqual({ statusCode: 400, payload: { error: 'Invalid battle action.' } });
  });

  test('defaults to each active Pokémon’s first move when actions are omitted', () => {
    expect(simulate({})).toMatchObject({ statusCode: 200, payload: { battleState: { turn: 1 } } });
  });

  test('allows a valid switch', () => {
    expect(simulate({ playerAction: { type: 'switch', pokemonIndex: 1 } })).toMatchObject({
      statusCode: 200, payload: { battleState: { player1: { activePokemonIndex: 1 } } },
    });
  });
});
