const { randomInt } = require('node:crypto');
const { POKEDEX, buildTeam, validateTeam } = require('./teambuilder');
const champions = require('./champions/match');
const { createRandomTeam } = require('./champions/team');
const { MOVES, MOVE_CATEGORIES } = require('./moves');
const { Battle } = require('./battle');
const { InfoGatherer } = require('./infoGatherer');
const {
  DEFAULT_DIFFICULTY, isDifficulty, chooseCpuAction, chooseCpuReplacement,
} = require('./cpuPlayer');

const MATCH_VERSION = 1;
const MAX_ACTIONS = 512;
const MAX_TOKEN_LENGTH = 64_000;

function buildCatalog() {
  const moveOptions = Object.entries(MOVES)
    .filter(([, move]) => move.power > 0 || move.category === MOVE_CATEGORIES.STATUS)
    .map(([id, { name, type, category }]) => ({ id, name, type, category }));
  return Object.entries(POKEDEX).map(([id, entry]) => ({
    id,
    ...entry,
    moveOptions,
    baseStatTotal: Object.values(entry.baseStats).reduce((sum, value) => sum + value, 0),
  }));
}

function normalizeBattleRequest(body) {
  const playerTeam = buildTeam(body.playerTeam);
  const opponentTeam = buildTeam(body.opponentTeam);
  if (!playerTeam || !opponentTeam) {
    return { error: 'Invalid team payload. Check species IDs and moves.' };
  }

  const playerValidation = validateTeam(playerTeam);
  const opponentValidation = validateTeam(opponentTeam);
  if (!playerValidation.valid || !opponentValidation.valid) {
    return {
      error: 'Team validation failed.',
      details: { player: playerValidation.errors, opponent: opponentValidation.errors },
    };
  }

  return { playerTeam, opponentTeam };
}

function buildBattlePreview(body = {}) {
  const normalized = normalizeBattleRequest(body);
  if (normalized.error) return { statusCode: 400, payload: normalized };
  const battle = new Battle(normalized.playerTeam, normalized.opponentTeam);
  return {
    statusCode: 200,
    payload: {
      battleState: battle.getBattleState(),
      intel: new InfoGatherer(battle).getFullIntel('player1'),
    },
  };
}

function buildTurnSimulation(body = {}) {
  const normalized = normalizeBattleRequest(body);
  if (normalized.error) return { statusCode: 400, payload: normalized };
  const battle = new Battle(normalized.playerTeam, normalized.opponentTeam);
  const playerAction = validateAction(battle, battle.player1,
    body.playerAction ?? { type: 'move', moveId: normalized.playerTeam[0].moves[0] });
  const opponentAction = validateAction(battle, battle.player2,
    body.opponentAction ?? { type: 'move', moveId: normalized.opponentTeam[0].moves[0] });
  // This endpoint simulates a turn, not a match forfeit; match forfeits use /api/battle/turn.
  if (!playerAction || playerAction.type === 'forfeit' || !opponentAction || opponentAction.type === 'forfeit') {
    return failure(400, 'Invalid battle action.');
  }
  battle.executeTurn(playerAction, opponentAction);
  return {
    statusCode: 200,
    payload: {
      battleState: battle.getBattleState(),
      log: battle.log,
      intel: new InfoGatherer(battle).getFullIntel('player1'),
    },
  };
}

function failure(statusCode, error) {
  return { statusCode, payload: { error } };
}

function createMatchRandom(seed) {
  let state = seed;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
}

function describePokemon(pokemon) {
  return {
    species: pokemon.speciesId,
    level: pokemon.level,
    moves: pokemon.moves,
    nature: pokemon.nature,
    evs: pokemon.evs,
    ivs: pokemon.ivs,
  };
}

function createBattleResponse(match, battle) {
  return {
    statusCode: 200,
    payload: {
      battleId: Buffer.from(JSON.stringify(match)).toString('base64url'),
      revision: match.actions.length,
      difficulty: match.difficulty,
      battleState: battle.getBattleState(),
      events: battle.events,
      intel: new InfoGatherer(battle).getFullIntel('player1', { availableOnly: true }),
    },
  };
}

function startBattle(body) {
  const difficulty = body.difficulty ?? DEFAULT_DIFFICULTY;
  if (!isDifficulty(difficulty)) return failure(400, 'Invalid difficulty.');
  const normalized = normalizeBattleRequest(body);
  if (normalized.error) return { statusCode: 400, payload: normalized };

  const match = {
    version: MATCH_VERSION,
    seed: randomInt(1, 2 ** 32),
    difficulty,
    playerTeam: normalized.playerTeam.map(describePokemon),
    opponentTeam: normalized.opponentTeam.map(describePokemon),
    actions: [],
  };
  const battle = new Battle(normalized.playerTeam, normalized.opponentTeam, {
    random: createMatchRandom(match.seed),
  });
  return createBattleResponse(match, battle);
}

function decodeMatch(token) {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return null;
  }
  try {
    const match = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    if (match?.version !== MATCH_VERSION ||
        !Number.isInteger(match.seed) || match.seed <= 0 || match.seed >= 2 ** 32 ||
        !Array.isArray(match.actions) || match.actions.length > MAX_ACTIONS) {
      return null;
    }
    // Matches started before difficulty existed carry none.
    match.difficulty ??= DEFAULT_DIFFICULTY;
    return isDifficulty(match.difficulty) ? match : null;
  } catch {
    return null;
  }
}

function validateAction(battle, player, input) {
  if (!input || battle.isOver) return null;
  if (input.type === 'forfeit') return { type: 'forfeit' };

  if (input.type === 'switch' && Number.isInteger(input.pokemonIndex)) {
    const target = player.team[input.pokemonIndex];
    if (target?.isAlive && target !== player.active) {
      return { type: 'switch', pokemonIndex: input.pokemonIndex };
    }
  }

  if (input.type === 'move' && !battle.needsSwitch(player) && player.active.getAvailableMoves().includes(input.moveId)) {
    return { type: 'move', moveId: input.moveId };
  }
  return null;
}

function performPlayerAction(battle, action, difficulty) {
  battle.events = [];
  if (action.type === 'forfeit') {
    battle.finish('player2', 'Player 1 forfeited the battle.', 'forfeit');
    return;
  }

  if (battle.needsSwitch(battle.player1)) {
    battle.switchPokemon(battle.player1, action.pokemonIndex);
    battle.checkFainted();
    battle.checkWinCondition();
  } else {
    battle.executeTurn(action, chooseCpuAction(battle, difficulty));
  }

  while (battle.needsSwitch(battle.player2)) {
    battle.switchPokemon(battle.player2, chooseCpuReplacement(battle, difficulty));
    battle.checkFainted();
    battle.checkWinCondition();
  }
}

function playBattleTurn(body) {
  const match = decodeMatch(body.battleId);
  if (!match) return failure(400, 'Invalid battle.');
  const normalized = normalizeBattleRequest(match);
  if (normalized.error) return failure(400, 'Invalid battle teams.');
  const battle = new Battle(normalized.playerTeam, normalized.opponentTeam, {
    random: createMatchRandom(match.seed),
    recordEvents: false,
  });

  // Replaying only validated actions makes retries produce the same result on any API instance.
  const actions = [];
  for (const entry of match.actions) {
    const action = validateAction(battle, battle.player1, entry);
    if (!action) return failure(400, 'Invalid battle history.');
    performPlayerAction(battle, action, match.difficulty);
    actions.push(action);
  }
  if (battle.isOver || actions.length === MAX_ACTIONS) return failure(409, 'The battle has already ended.');

  const action = validateAction(battle, battle.player1, body.playerAction);
  if (!action) return failure(400, 'Invalid battle action.');
  battle.recordEvents = true;
  performPlayerAction(battle, action, match.difficulty);
  actions.push(action);
  if (actions.length === MAX_ACTIONS) {
    battle.finish('draw', 'The battle reached its action limit.', 'actionLimit');
  }

  return createBattleResponse({
    version: MATCH_VERSION,
    seed: match.seed,
    difficulty: match.difficulty,
    playerTeam: normalized.playerTeam.map(describePokemon),
    opponentTeam: normalized.opponentTeam.map(describePokemon),
    actions,
  }, battle);
}

/** Matches played by the rules of Pokémon Champions, see docs/champions-battle-design.md. */
function routeChampions(path, body) {
  try {
    if (path === '/api/champions/random-team') return { statusCode: 200, payload: { team: createRandomTeam() } };
    if (path === '/api/champions/start') return { statusCode: 200, payload: champions.startMatch(body) };
    if (path === '/api/champions/turn') return { statusCode: 200, payload: champions.playTurn(body) };
  } catch (error) {
    if (!(error instanceof champions.MatchError)) throw error;
    return { statusCode: error.statusCode, payload: { error: error.message, details: error.details } };
  }
  return failure(404, 'Not found');
}

function routeApi(method, path, input) {
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  if (method === 'GET' && path === '/api/health') {
    return { statusCode: 200, payload: { ok: true } };
  }
  if (method === 'GET' && path === '/api/pokedex') {
    return { statusCode: 200, payload: { pokemon: buildCatalog() } };
  }
  if (method === 'GET' && path === '/api/moves') {
    return { statusCode: 200, payload: { moves: MOVES } };
  }
  if (method === 'POST' && path === '/api/teams/validate') {
    const team = buildTeam(body.team);
    if (!team) return { statusCode: 400, payload: { valid: false, errors: ['Invalid team payload.'] } };
    return { statusCode: 200, payload: validateTeam(team) };
  }
  if (method === 'POST' && path === '/api/battle/preview') return buildBattlePreview(body);
  if (method === 'POST' && path === '/api/battle/simulate-turn') return buildTurnSimulation(body);
  if (method === 'POST' && path === '/api/battle/start') return startBattle(body);
  if (method === 'POST' && path === '/api/battle/turn') return playBattleTurn(body);
  if (method === 'POST' && path.startsWith('/api/champions/')) return routeChampions(path, body);
  return failure(404, 'Not found');
}

module.exports = { buildCatalog, buildBattlePreview, buildTurnSimulation, routeApi };
