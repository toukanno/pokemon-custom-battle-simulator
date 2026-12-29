const { dex } = require('./dex');

const cache = new Map();
const title = (type) => type[0].toUpperCase() + type.slice(1);

function typeMultiplier(moveType, defenderTypes) {
  if (!dex.getImmunity(moveType, defenderTypes)) return 0;
  return 2 ** dex.getEffectiveness(moveType, defenderTypes);
}

/**
 * Type matchup of a move against a Pokémon's types: 0, 0.25, 0.5, 1, 2 or 4,
 * or null for moves that deal no damage. Abilities are left out on purpose,
 * because showing their effect would give away an ability not yet seen.
 */
function matchup(moveId, defenderTypes) {
  const key = `${moveId}/${defenderTypes.join()}`;
  if (cache.has(key)) return cache.get(key);
  const move = dex.moves.get(moveId);
  let result = null;
  if (move.category !== 'Status') {
    const types = defenderTypes.map(title);
    result = moveId === 'struggle' ? 1 : typeMultiplier(move.type, types);
    if (moveId === 'freezedry' && types.includes('Water')) result *= 4;
    if (moveId === 'flyingpress') result *= typeMultiplier('Flying', types);
    if (move.ohko || move.damage || move.damageCallback) result = result === 0 ? 0 : 1;
  }
  cache.set(key, result);
  return result;
}

module.exports = { matchup, typeMultiplier };
