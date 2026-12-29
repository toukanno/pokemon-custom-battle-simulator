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

// Doing nothing for this many turns in a row loses the match. Sending in a
// replacement belongs to the turn it happens in, so it isn't counted again.
const MAX_IDLE = 2;

// Showing a turn never takes this long; a longer gap means the page was asleep.
const MAX_PLAYBACK = 60_000;

// The network adds a little to every request; don't punish it.
const GRACE = 3_000;

function readTime(input) {
  const ms = input?.ms ?? 0;
  const elapsed = Math.max(input?.elapsed ?? 0, ms);
  const valid = [ms, elapsed].every((value) => Number.isFinite(value) && value >= 0);
  return valid ? { ms: Math.round(ms), elapsed: Math.round(elapsed) } : null;
}

/**
 * What a decision costs on the clocks. A page that was closed or asleep reports
 * hours, but the game would have moved on when the time was up, so no more than
 * that is counted.
 */
function measure(time, phase, clock, timedOut) {
  const allowed = phase === 'select' ? LIMITS.selection : clock.turn;
  const late = timedOut || time.ms > allowed + GRACE;
  const ms = late ? allowed : Math.min(time.ms, allowed);
  return { ms, elapsed: Math.min(time.elapsed - time.ms, MAX_PLAYBACK) + ms, late };
}

/** Adds up the time a list of past actions took. */
function readClock(actions) {
  const clock = { playerUsed: 0, matchUsed: 0, idle: 0 };
  for (const action of actions) {
    if (action.phase === 'select') continue;
    clock.playerUsed += Math.min(action.ms, LIMITS.turn);
    clock.matchUsed += action.elapsed;
    if (!action.idle) clock.idle = 0;
    else if (action.phase === 'turn') clock.idle += 1;
  }
  return clock;
}

/** How long the player has for the next decision. */
function describeClock(clock) {
  return {
    turn: Math.max(0, Math.min(LIMITS.turn, LIMITS.player - clock.playerUsed, LIMITS.match - clock.matchUsed)),
    player: Math.max(0, LIMITS.player - clock.playerUsed),
    match: Math.max(0, LIMITS.match - clock.matchUsed),
    idle: clock.idle,
  };
}

/** The result the clock forces once `action` has been added, if any. */
function judgeClock(clock) {
  if (clock.matchUsed >= LIMITS.match) return { winner: 'draw', reason: 'matchTime' };
  if (clock.playerUsed >= LIMITS.player) return { winner: 'opponent', reason: 'playerTime' };
  if (clock.idle >= MAX_IDLE) return { winner: 'opponent', reason: 'idle' };
  return null;
}

module.exports = { LIMITS, MAX_IDLE, GRACE, MAX_PLAYBACK, readTime, measure, readClock, describeClock, judgeClock };
