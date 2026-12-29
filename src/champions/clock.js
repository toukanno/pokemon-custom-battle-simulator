/**
 * Time limits of a ranked single battle, in milliseconds.
 *
 * The client measures how long the player thought (`ms`) and how long it has
 * been since the last response (`elapsed`), and sends both with every action.
 * They are stored in the action history, so replaying a match never depends on
 * the server's own clock.
 */
const LIMITS = {
  selection: 90_000,
  turn: 45_000,
  player: 7 * 60_000,
  match: 20 * 60_000,
};

// Doing nothing for this many decisions in a row loses the match.
const MAX_IDLE = 2;

// The network adds a little to every request; don't punish it.
const GRACE = 3_000;

function readTime(input) {
  const ms = input?.ms ?? 0;
  const elapsed = Math.max(input?.elapsed ?? 0, ms);
  const valid = [ms, elapsed].every((value) => Number.isFinite(value) && value >= 0 && value <= 24 * 60 * 60_000);
  return valid ? { ms: Math.round(ms), elapsed: Math.round(elapsed) } : null;
}

/** Adds up the time a list of past actions took. */
function readClock(actions) {
  const clock = { playerUsed: 0, matchUsed: 0, idle: 0 };
  for (const action of actions) {
    if (action.phase === 'select') continue;
    clock.playerUsed += Math.min(action.ms, LIMITS.turn);
    clock.matchUsed += action.elapsed;
    clock.idle = action.idle ? clock.idle + 1 : 0;
  }
  return clock;
}

/** How long the player has for the next decision. */
function describeClock(clock) {
  return {
    turn: Math.min(LIMITS.turn, Math.max(0, LIMITS.player - clock.playerUsed)),
    player: Math.max(0, LIMITS.player - clock.playerUsed),
    match: Math.max(0, LIMITS.match - clock.matchUsed),
  };
}

/** The result the clock forces once `action` has been added, if any. */
function judgeClock(clock) {
  if (clock.matchUsed >= LIMITS.match) return { winner: 'draw', reason: 'matchTime' };
  if (clock.playerUsed >= LIMITS.player) return { winner: 'opponent', reason: 'playerTime' };
  if (clock.idle >= MAX_IDLE) return { winner: 'opponent', reason: 'idle' };
  return null;
}

module.exports = { LIMITS, MAX_IDLE, GRACE, readTime, readClock, describeClock, judgeClock };
