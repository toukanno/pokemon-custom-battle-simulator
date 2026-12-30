const { dex } = require('./dex');

const title = (type) => type[0].toUpperCase() + type.slice(1);

// Abilities that turn Normal moves into another type.
const CHANGES_NORMAL = { galvanize: 'electric', pixilate: 'fairy', aerilate: 'flying', refrigerate: 'ice', dragonize: 'dragon' };
const WEATHER_TYPES = { sunnyday: 'fire', raindance: 'water', sandstorm: 'rock', snowscape: 'ice' };
const TERRAIN_TYPES = { electricterrain: 'electric', grassyterrain: 'grass', mistyterrain: 'fairy', psychicterrain: 'psychic' };
const MASK_TYPES = { ogerponwellspring: 'water', ogerponhearthflame: 'fire', ogerponcornerstone: 'rock' };
const RAGING_BULL_TYPES = { taurospaldeacombat: 'fighting', taurospaldeablaze: 'fire', taurospaldeaaqua: 'water' };

function typeMultiplier(moveType, defenderTypes) {
  if (!dex.getImmunity(moveType, defenderTypes)) return 0;
  return 2 ** dex.getEffectiveness(moveType, defenderTypes);
}

/** The weather a Pokémon's own moves are used in. */
const weatherOf = (state, attacker) => (attacker?.ability === 'megasol' ? 'sunnyday' : state.weather?.id);

/** Whether something keeps a Pokémon on the ground that could otherwise float. */
const isPulledDown = ({ item, effects = [] }, state) => item === 'ironball' ||
  state.fields.some(({ id }) => id === 'gravity') || effects.some(({ id }) => ['smackdown', 'ingrain'].includes(id));

/** Whether a Pokémon ({ types, ability, item, effects }) stands on the ground, as far as is known. */
const isGrounded = (pokemon, state) => isPulledDown(pokemon, state) ||
  (!pokemon.types.includes('flying') && !['levitate', 'eelevate'].includes(pokemon.ability) && pokemon.item !== 'airballoon');

/** The type a move has when this Pokémon ({ species, types, ability, item }) uses it now. */
function typeOf(moveId, attacker, state) {
  const move = dex.moves.get(moveId);
  if (moveId === 'weatherball') return WEATHER_TYPES[weatherOf(state, attacker)] ?? 'normal';
  if (moveId === 'terrainpulse') return (isGrounded(attacker, state) && state.fields.map(({ id }) => TERRAIN_TYPES[id]).find(Boolean)) || 'normal';
  if (moveId === 'ragingbull') return RAGING_BULL_TYPES[attacker.species] ?? 'normal';
  if (moveId === 'aurawheel') return attacker.species === 'morpekohangry' ? 'dark' : 'electric';
  if (moveId === 'terablast') return attacker.tera ?? 'normal';
  if (moveId === 'terastarstorm') return attacker.species === 'terapagosstellar' ? 'stellar' : 'normal';
  if (moveId === 'ivycudgel') return MASK_TYPES[attacker.species.replace(/tera$/, '')] ?? 'grass';
  if (moveId === 'revelationdance') return attacker.types[0] ?? 'normal';
  if (moveId === 'hiddenpower') return 'dark';
  if (moveId === 'struggle' || !move.exists) return 'normal';
  if (attacker.ability === 'normalize' && move.category !== 'Status') return 'normal';
  if (attacker.ability === 'liquidvoice' && move.flags.sound) return 'water';
  const type = move.type.toLowerCase();
  return type === 'normal' && move.category !== 'Status' ? CHANGES_NORMAL[attacker.ability] ?? type : type;
}

/**
 * How well a move works against a Pokémon's types ({ types, item, effects }): 0, 0.25, 0.5, 1, 2 or 4, or
 * null for moves that deal no damage. The defender's ability is left out on
 * purpose, because showing its effect would give away one not yet seen.
 */
function effectivenessOf(moveId, attacker, defender, state) {
  const move = dex.moves.get(moveId);
  // A Pokémon that has to rest is offered a move that doesn't exist, "recharge".
  if (move.category === 'Status' || !move.exists) return null;
  if (moveId === 'struggle') return 1;
  const type = title(typeOf(moveId, attacker, state));
  let types = defender.types.map(title);
  if (['scrappy', 'mindseye'].includes(attacker.ability) && ['Normal', 'Fighting'].includes(type)) types = types.filter((entry) => entry !== 'Ghost');
  if (type === 'Ground' && isPulledDown(defender, state)) types = types.filter((entry) => entry !== 'Flying');
  if (moveId === 'thousandarrows' && types.includes('Flying')) return 1;
  let result = type === 'Stellar' ? (defender.tera ? 2 : 1) : typeMultiplier(type, types);
  if (moveId === 'freezedry' && types.includes('Water')) result *= 4;
  if (moveId === 'flyingpress') result *= typeMultiplier('Flying', types);
  if (move.ohko || move.damage || move.damageCallback) return result === 0 ? 0 : 1;
  return result;
}

const IMMUNE = {
  levitate: 'ground', eelevate: 'ground', eartheater: 'ground', flashfire: 'fire', wellbakedbody: 'fire', waterabsorb: 'water', stormdrain: 'water',
  dryskin: 'water', voltabsorb: 'electric', lightningrod: 'electric', motordrive: 'electric', sapsipper: 'grass',
};

/** Abilities that let only super effective moves through. */
const ONLY_WEAKNESSES = new Set(['wonderguard', 'mysticpower']);

// Abilities, and moves, that the defender's ability can't get in the way of.
const IGNORES_ABILITY = new Set(['moldbreaker', 'teravolt', 'turboblaze']);
const ignoresAbility = (attacker, move) => IGNORES_ABILITY.has(attacker.ability) || Boolean(move.ignoreAbility);

/** Whether an ability or item of the defender ({ ability, item }, null if unknown) lets the move do nothing. */
function isBlocked(moveId, attacker, defender, state) {
  const move = dex.moves.get(moveId);
  const type = typeOf(moveId, attacker, state);
  const ability = ignoresAbility(attacker, move) ? null : defender.ability;
  const grounded = isPulledDown(defender, state);
  if (type === 'ground' && grounded && ['levitate', 'eelevate'].includes(ability)) return false;
  if (type === 'ground' && !grounded && defender.item === 'airballoon') return true;
  if (ONLY_WEAKNESSES.has(ability) && moveId !== 'struggle' && (effectivenessOf(moveId, attacker, defender, state) ?? 2) <= 1) return true;
  return IMMUNE[ability] === type || (ability === 'soundproof' && Boolean(move.flags.sound)) || (ability === 'bulletproof' && Boolean(move.flags.bullet));
}

module.exports = { IMMUNE, ONLY_WEAKNESSES, ignoresAbility, isBlocked, typeMultiplier, CHANGES_NORMAL, isGrounded, typeOf, weatherOf, effectivenessOf };
