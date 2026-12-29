const { dex } = require('./dex');
const cpu = require('./cpu');
const { estimate } = require('./estimate');

const SCREENS = { Physical: ['reflect', 'auroraveil'], Special: ['lightscreen', 'auroraveil'] };
const BREAKS_SCREENS = new Set(['brickbreak', 'psychicfangs', 'ragingbull']);
const FIXED = new Set(['superfang', 'naturesmadness', 'ruination', 'finalgambit']);

/**
 * About how much of an opponent's HP a move takes, as [least, most] in percent
 * of its full HP, or null where there's nothing to tell. It knows only what the
 * player knows: `foe` is what the log has shown, and its stats are guessed from
 * a usual spread.
 */
function damageHint(moveId, pokemon, seen, foe, state, { doubles = false, shared = false } = {}) {
  const move = dex.moves.get(moveId);
  if (!move.exists || move.category === 'Status' || !foe || foe.fainted) return null;
  const defender = cpu.foe(foe);
  const damage = estimate(moveId, cpu.own(pokemon, seen, false), defender, state);
  if (!damage) return null;
  const percent = (value) => Math.round((100 * value) / defender.stats.hp);
  if (move.damage || move.ohko || FIXED.has(moveId)) return [percent(damage), percent(damage)];
  const screened = !move.willCrit && !BREAKS_SCREENS.has(moveId) && pokemon.ability !== 'infiltrator' && state.opponent.conditions.some(({ id }) => SCREENS[move.category].includes(id));
  // The estimate is the middle of what chance allows, 0.85 to 1.
  const top = (damage / 0.925) * (shared ? 0.75 : 1) * (screened ? (doubles ? 2 / 3 : 0.5) : 1);
  // It takes three hits for a move that strikes two to five times.
  const varies = Array.isArray(move.multihit) && pokemon.ability !== 'skilllink';
  const [few, many] = varies ? [pokemon.item === 'loadeddice' ? 4 : move.multihit[0], move.multihit[1]] : [3, 3];
  return [percent((top * 0.85 * few) / 3), percent((top * many) / 3)];
}

module.exports = { damageHint };
