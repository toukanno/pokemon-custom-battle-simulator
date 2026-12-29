const { InfoGatherer } = require('./infoGatherer');
const { MOVE_CATEGORIES, getMoveById } = require('./moves');
const { getEffectiveness } = require('./types');

// The CPU always plays player2. It is never given the action the player picked
// this turn, and it draws randomness only from battle.random, so replaying a
// match always reproduces the same CPU choices.

// How often the CPU skips the matchup analysis and just uses any usable move.
const CARELESS_RATES = { easy: 1, normal: 0.5, hard: 0 };

const DIFFICULTIES = Object.keys(CARELESS_RATES);
// "hard" is how the CPU played before difficulty existed, so matches and API
// calls that name no difficulty keep behaving exactly as they did.
const DEFAULT_DIFFICULTY = 'hard';

function isDifficulty(value) {
  return DIFFICULTIES.includes(value);
}

function isCareless(battle, difficulty) {
  const rate = CARELESS_RATES[difficulty];
  // "hard" must not draw a number: that would shift the luck of older matches.
  return rate > 0 && battle.random() < rate;
}

function chooseCpuAction(battle, difficulty = DEFAULT_DIFFICULTY) {
  if (isCareless(battle, difficulty)) {
    const moves = battle.player2.active.getAvailableMoves();
    return { type: 'move', moveId: moves[Math.floor(battle.random() * moves.length)] };
  }

  const intel = new InfoGatherer(battle);
  const [bestMove] = intel.getBestMove('player2', { availableOnly: true });
  if (bestMove.score <= 0) {
    const targetTypes = battle.player1.active.types;
    const alternative = intel.getSwitchRecommendations('player2').find(({ index }) =>
      battle.player2.team[index].getAvailableMoves().some(id => {
        const move = getMoveById(id);
        return move.category !== MOVE_CATEGORIES.STATUS &&
          (move.type === null || getEffectiveness(move.type, targetTypes) > 0);
      })
    );
    if (alternative) return { type: 'switch', pokemonIndex: alternative.index };
  }
  return { type: 'move', moveId: bestMove.moveId };
}

/** Team index of the Pokémon the CPU sends out after a knockout. */
function chooseCpuReplacement(battle, difficulty = DEFAULT_DIFFICULTY) {
  if (isCareless(battle, difficulty)) return battle.player2.team.findIndex(pokemon => pokemon.isAlive);
  return new InfoGatherer(battle).getSwitchRecommendations('player2')[0].index;
}

module.exports = {
  DIFFICULTIES, DEFAULT_DIFFICULTY, isDifficulty, chooseCpuAction, chooseCpuReplacement,
};
