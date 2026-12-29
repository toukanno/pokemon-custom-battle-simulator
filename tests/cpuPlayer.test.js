const { Battle } = require('../src/battle');
const { routeApi } = require('../src/battleApi');
const { DIFFICULTIES, chooseCpuAction, chooseCpuReplacement } = require('../src/cpuPlayer');
const { InfoGatherer } = require('../src/infoGatherer');
const { MOVES } = require('../src/moves');
const { POKEDEX, buildTeam } = require('../src/teambuilder');

const post = (path, body) => routeApi('POST', '/api/battle/' + path, body);
const decode = token => JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
const encode = match => Buffer.from(JSON.stringify(match)).toString('base64url');

function createRandom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function sample(list, count, random) {
  const pool = [...list];
  return Array.from({ length: count }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);
}

function randomTeam(random) {
  return sample(Object.keys(POKEDEX), 3, random)
    .map(species => ({ species, moves: sample(Object.keys(MOVES), 4, random) }));
}

/** Plays a match against a player who always follows the in-game move advice. */
function playMatch(playerTeam, cpuTeam, difficulty, random) {
  const battle = new Battle(buildTeam(playerTeam), buildTeam(cpuTeam), { random, recordEvents: false });
  const intel = new InfoGatherer(battle);
  while (!battle.isOver) {
    if (battle.needsSwitch(battle.player1)) {
      battle.switchPokemon(battle.player1, intel.getSwitchRecommendations('player1')[0].index);
    } else if (battle.needsSwitch(battle.player2)) {
      battle.switchPokemon(battle.player2, chooseCpuReplacement(battle, difficulty));
    } else {
      const [{ moveId }] = intel.getBestMove('player1', { availableOnly: true });
      battle.executeTurn({ type: 'move', moveId }, chooseCpuAction(battle, difficulty));
      continue;
    }
    battle.checkFainted();
    battle.checkWinCondition();
  }
  return battle.winner;
}

test('each difficulty wins clearly more often than the one below it', () => {
  const winRates = Object.fromEntries(DIFFICULTIES.map(difficulty => {
    const random = createRandom(20261229);
    let wins = 0;
    for (let i = 0; i < 200; i++) {
      const [a, b] = [randomTeam(random), randomTeam(random)];
      // Both sides get to use both teams, so a lucky draw of teams cancels out.
      if (playMatch(a, b, difficulty, random) === 'player2') wins++;
      if (playMatch(b, a, difficulty, random) === 'player2') wins++;
    }
    return [difficulty, wins / 400];
  }));

  expect(winRates.easy).toBeLessThan(0.2);
  expect(winRates.normal).toBeGreaterThan(winRates.easy + 0.1);
  expect(winRates.hard).toBeGreaterThan(winRates.normal + 0.1);
});

describe('difficulty in the battle API', () => {
  const teams = {
    playerTeam: [
      { species: 'charizard', moves: ['flamethrower', 'dragonClaw', 'quickAttack', 'protect'] },
      { species: 'blastoise', moves: ['surf', 'iceBeam', 'ironTail', 'toxic'] },
    ],
    opponentTeam: [
      { species: 'venusaur', moves: ['leafBlade', 'earthquake', 'toxic', 'protect'] },
      { species: 'golem', moves: ['earthquake', 'stealthRock', 'ironTail', 'tackle'] },
      { species: 'gengar', moves: ['shadowBall', 'thunderbolt', 'willOWisp', 'recover'] },
    ],
  };

  function playToEnd(battleId) {
    const responses = [];
    let payload = { battleId, battleState: null };
    let action = { type: 'move', moveId: 'flamethrower' };
    do {
      const response = post('turn', { battleId: payload.battleId, playerAction: action });
      expect(response.statusCode).toBe(200);
      ({ payload } = response);
      responses.push(payload);
      action = payload.battleState.player1.needsSwitch
        ? { type: 'switch', pokemonIndex: payload.intel.switchOptions[0].index }
        : { type: 'move', moveId: payload.intel.bestMoves[0].moveId };
    } while (!payload.battleState.isOver);
    return responses;
  }

  test.each(DIFFICULTIES)('%s is kept for the whole match and replays identically', difficulty => {
    const { battleId, difficulty: started } = post('start', { ...teams, difficulty }).payload;
    expect(started).toBe(difficulty);

    const responses = playToEnd(battleId);
    expect(responses.every(response => response.difficulty === difficulty)).toBe(true);
    expect(playToEnd(battleId)).toEqual(responses);
  });

  test('a match without a difficulty continues as hard', () => {
    const match = decode(post('start', teams).payload.battleId);
    expect(match.difficulty).toBe('hard');

    const { difficulty: _, ...olderMatch } = match;
    expect(playToEnd(encode(olderMatch))).toEqual(playToEnd(encode(match)));
  });

  test.each(['extreme', '', 1, ['hard'], 'constructor'])('rejects an unknown difficulty (%j)', difficulty => {
    expect(post('start', { ...teams, difficulty })).toEqual({
      statusCode: 400, payload: { error: 'Invalid difficulty.' },
    });
    const match = decode(post('start', teams).payload.battleId);
    expect(post('turn', {
      battleId: encode({ ...match, difficulty }),
      playerAction: { type: 'move', moveId: 'flamethrower' },
    })).toEqual({ statusCode: 400, payload: { error: 'Invalid battle.' } });
  });
});
