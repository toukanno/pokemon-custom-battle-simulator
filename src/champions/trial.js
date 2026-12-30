const { randomInt } = require('node:crypto');
const cpu = require('./cpu');
const cpuDoubles = require('./cpuDoubles');
const { MatchError, VERSION, Table, encode } = require('./match');
const { STYLES, checkTeam, createRandomTeam, isStyle } = require('./team');
const { DEFAULT_POOL, areKinds, isPool } = require('./catalog');

const LEVEL = 'hard';
const MAX_STEPS = 400;

// A game takes about 40 ms, a double battle twice that.
const MAX_GAMES = 25;
const KEPT_LOSSES = 2;

/**
 * Lets the CPU play a team against teams of its own, itself on both sides.
 * `battleId` lets some of the defeats, or a single game, be watched like any
 * other match.
 */
function playTrials({ team, pool = DEFAULT_POOL, style = 'singles', without = [], games = 1 } = {}, random = Math.random) {
  if (!Number.isInteger(games) || games < 1 || games > MAX_GAMES) throw new MatchError(400, `一度に試せるのは${MAX_GAMES}戦までです。`);
  if (!isStyle(style)) throw new MatchError(400, '対戦の形式が正しくありません。');
  if (!isPool(pool)) throw new MatchError(400, '使えるポケモンの選び方が正しくありません。');
  if (!areKinds(without)) throw new MatchError(400, '使わないポケモンの分類が正しくありません。');
  const player = checkTeam(team, pool, style, without);
  if (player.errors) throw new MatchError(400, player.errors[0], player.errors);
  let losses = 0;
  return {
    games: Array.from({ length: games }, () => {
      const { battleId, ...game } = playTrial(player.team, { pool, style, without }, random);
      return games === 1 || (game.winner === 'opponent' && (losses += 1) <= KEPT_LOSSES) ? { ...game, battleId } : game;
    }),
  };
}

function playTrial(team, { pool, style, without }, random) {
  const match = {
    version: VERSION, seed: Array.from({ length: 4 }, () => randomInt(65536)), difficulty: LEVEL,
    player: team, opponent: createRandomTeam(random, 1.5, pool, style, without), turns: [],
    ...(pool !== DEFAULT_POOL && { pool }), ...(style !== 'singles' && { style }), ...(without.length > 0 && { without }),
  };
  const table = new Table(match);
  const { choose } = style === 'doubles' ? cpuDoubles : cpu;
  const turns = [];
  for (let step = 0; step < MAX_STEPS && !table.battle.ended; step += 1) {
    const sides = ['p1', 'p2'].filter((side) => table.request(side));
    if (sides.length === 0) break;
    const { teamPreview, forceSwitch } = table.request(sides[0]);
    // Both think before either choice is entered. One that is turned down is thought over with what that showed.
    const plans = sides.map((side) => choose(table, LEVEL, random, side));
    const choices = sides.map((side, index) => {
      let choice = plans[index];
      for (let i = 0; i < 6; i += 1) {
        if (table.battle.choose(side, choice)) return [side, choice];
        choice = choose(table, LEVEL, random, side);
      }
      throw new Error(`The CPU has no valid choice: ${choice}`);
    });
    table.readLog();
    turns.push({ phase: teamPreview ? 'select' : forceSwitch ? 'switch' : 'turn', ms: 0, elapsed: 0, choices });
  }
  const { winner } = table.battle;
  return {
    winner: winner === 'player' ? 'player' : winner === 'opponent' ? 'opponent' : 'draw',
    turn: table.battle.turn,
    picks: table.side('p1').pokemon.slice(0, STYLES[style].picks).map(({ name }) => Number(name)),
    opponents: table.side('p2').pokemon.slice(0, STYLES[style].picks).map(({ name }) => match.opponent[Number(name)].species),
    battleId: encode({ ...match, turns }),
  };
}

module.exports = { playTrials, MAX_GAMES };
