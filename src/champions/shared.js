const { MatchError, Table, decode, enterPlayerChoice, respond, startMatch, toChoice } = require('./match');

/**
 * A match between two people at one screen. It is the same match as against
 * the CPU, except that the second side is played by hand as well, and that
 * nobody is timed. Every answer holds what each of them may see, as `seats`.
 */
const SIDES = ['p1', 'p2'];

const seatsOf = (match, table, shown = [0, 0]) => SIDES.map((sideId, seat) => respond(match, table, table.logs[sideId].events.slice(shown[seat]), sideId));

function startShared({ team, opponentTeam, pool, style, without } = {}) {
  if (opponentTeam === undefined) throw new MatchError(400, '2人目のチームを選んでください。');
  const match = decode(startMatch({ team, opponentTeam, pool, style, without }).battleId);
  return { seats: seatsOf(match, new Table(match)) };
}

/** Plays what both have chosen. `actions` has one for each seat; whoever has nothing to decide leaves theirs out. */
function playShared({ battleId, actions } = {}) {
  const match = decode(battleId);
  if (!match) throw new MatchError(400, '対戦データが正しくありません。');
  if (!Array.isArray(actions)) throw new MatchError(400, '行動が正しくありません。');
  const table = new Table(match);
  if (table.battle.ended || table.result) throw new MatchError(409, 'この対戦は終わっています。');
  const shown = SIDES.map((sideId) => table.logs[sideId].events.length);

  const quitter = actions.findIndex((action) => action?.type === 'forfeit');
  if (quitter >= 0) {
    table.result = { winner: quitter === 0 ? 'opponent' : 'player', reason: 'forfeit' };
    return { seats: seatsOf(match, table, shown) };
  }

  const waiting = SIDES.filter((sideId) => table.request(sideId));
  const { teamPreview, forceSwitch } = table.request(waiting[0]);
  const choices = [];
  // Both are written down first: entering one could change what the other is offered.
  const written = waiting.map((sideId) => {
    const seat = SIDES.indexOf(sideId);
    const action = actions[seat];
    if (!action || typeof action !== 'object') throw new MatchError(400, '行動が正しくありません。', { seat });
    return withSeat(seat, () => [sideId, toChoice(table, action, sideId), action]);
  });
  for (const [sideId, choice, action] of written) withSeat(SIDES.indexOf(sideId), () => choices.push([sideId, enterPlayerChoice(table, choice, action, sideId)]));
  table.readLog();
  const next = { ...match, turns: [...match.turns, { phase: teamPreview ? 'select' : forceSwitch ? 'switch' : 'turn', ms: 0, elapsed: 0, choices }] };
  return { seats: seatsOf(next, table, shown) };
}

/** Says whose choice was turned down. */
function withSeat(seat, task) {
  try {
    return task();
  } catch (error) {
    if (error instanceof MatchError) error.details = { ...error.details, seat };
    throw error;
  }
}

module.exports = { startShared, playShared };
