const cpu = require('./cpu');
const cpuDoubles = require('./cpuDoubles');
const { MatchError, Table, decode } = require('./match');

/** One place's part of a choice in the simulator's wording, as an action of the client. */
function readPart(part, table) {
  const [kind, id, ...rest] = part.split(' ');
  if (kind === 'switch') return { type: 'switch', index: Number(table.side('p1').pokemon[Number(id) - 1].name) };
  if (kind !== 'move') return null;
  const place = rest.map(Number).find((value) => value);
  return {
    type: 'move', move: id, mega: rest.includes('mega'), tera: rest.includes('terastallize'),
    ...(place && { target: { side: place > 0 ? 'opponent' : 'player', position: Math.abs(place) - 1 } }),
  };
}

/**
 * What the CPU at its best would do in the player's place, knowing no more than
 * the player does: one action for each place of the field.
 */
function advise({ battleId } = {}, random = Math.random) {
  const match = decode(battleId);
  if (!match) throw new MatchError(400, '対戦データが正しくありません。');
  const table = new Table(match);
  const request = table.request('p1');
  if (!request || request.teamPreview || table.result) throw new MatchError(409, '今はヒントを出せません。');
  const choice = (table.style === 'doubles' ? cpuDoubles : cpu).choose(table, 'hard', random, 'p1');
  return { actions: choice.split(', ').map((part) => readPart(part, table)) };
}

module.exports = { advise };
