const { dex } = require('./dex');
const { matchup, typeMultiplier } = require('./matchup');

/**
 * Average damage of a move from what one player can know, near enough to rank
 * the CPU's choices. The simulator, not this file, decides what really happens.
 *
 * A Pokémon here is { species, types, stats, hp, status, boosts, item, ability }
 * with lower-case types; an unknown item or ability is null.
 */

const title = (type) => type[0].toUpperCase() + type.slice(1);
const stage = (value = 0) => (value >= 0 ? (2 + value) / 2 : 2 / (2 - value));

const IMMUNE = {
  levitate: 'ground', eelevate: 'ground', eartheater: 'ground', flashfire: 'fire', wellbakedbody: 'fire', waterabsorb: 'water', stormdrain: 'water',
  dryskin: 'water', voltabsorb: 'electric', lightningrod: 'electric', motordrive: 'electric', sapsipper: 'grass',
};
const RESISTS = {
  thickfat: { fire: 0.5, ice: 0.5 }, heatproof: { fire: 0.5 }, waterbubble: { fire: 0.5 }, purifyingsalt: { ghost: 0.5 }, dryskin: { fire: 1.25 }, fluffy: { fire: 2 },
};
const TYPE_BOOSTS = {
  firemane: { fire: 1.5 }, waterbubble: { water: 2 }, transistor: { electric: 1.3 }, dragonsmaw: { dragon: 1.5 }, steelyspirit: { steel: 1.5 },
  fairyaura: { fairy: 4 / 3 },
};
const PINCH = { blaze: 'fire', torrent: 'water', overgrow: 'grass', swarm: 'bug' };
const CHANGES_NORMAL = { pixilate: 'fairy', aerilate: 'flying', refrigerate: 'ice', dragonize: 'dragon' };
const FLAG_BOOSTS = { toughclaws: ['contact', 1.3], ironfist: ['punch', 1.2], strongjaw: ['bite', 1.5], megalauncher: ['pulse', 1.5], sharpness: ['slicing', 1.5], punkrock: ['sound', 1.3] };
const TYPE_ITEMS = {
  silkscarf: 'normal', charcoal: 'fire', mysticwater: 'water', magnet: 'electric', miracleseed: 'grass', nevermeltice: 'ice', blackbelt: 'fighting',
  poisonbarb: 'poison', softsand: 'ground', sharpbeak: 'flying', twistedspoon: 'psychic', silverpowder: 'bug', hardstone: 'rock', spelltag: 'ghost',
  dragonfang: 'dragon', blackglasses: 'dark', metalcoat: 'steel', fairyfeather: 'fairy',
};
const TERRAIN_TYPES = { electricterrain: 'electric', grassyterrain: 'grass', psychicterrain: 'psychic' };
const SPEED_WEATHER = { swiftswim: 'raindance', chlorophyll: 'sunnyday', sandrush: 'sandstorm', slushrush: 'snowscape' };

const weatherOf = (state, attacker) => (attacker?.ability === 'megasol' ? 'sunnyday' : state.weather?.id);
const hasField = (state, id) => state.fields.some((field) => field.id === id);
const isGrounded = (pokemon) => !pokemon.types.includes('flying') && !['levitate', 'eelevate'].includes(pokemon.ability) && pokemon.item !== 'airballoon';
const weightOf = (pokemon) => dex.species.get(pokemon.species).weighthg / 10;
const positive = (boosts) => Object.values(boosts).reduce((sum, value) => sum + Math.max(0, value), 0);

function speedOf(pokemon, state, conditions = []) {
  let speed = pokemon.stats.spe * stage(pokemon.boosts.spe);
  if (pokemon.status === 'par' && pokemon.ability !== 'quickfeet') speed *= 0.5;
  if (pokemon.item === 'choicescarf') speed *= 1.5;
  if (pokemon.item === 'ironball') speed *= 0.5;
  if (SPEED_WEATHER[pokemon.ability] && SPEED_WEATHER[pokemon.ability] === state.weather?.id) speed *= 2;
  if (pokemon.ability === 'surgesurfer' && hasField(state, 'electricterrain')) speed *= 2;
  if (conditions.some(({ id }) => id === 'tailwind')) speed *= 2;
  return speed;
}

/** Base power of moves whose power depends on the situation. */
function powerOf(move, attacker, defender, state) {
  const health = attacker.hp / attacker.stats.hp;
  switch (move.id) {
    case 'eruption': case 'waterspout': case 'dragonenergy': return Math.max(1, 150 * health);
    case 'flail': case 'reversal': return health > 0.68 ? 20 : health > 0.35 ? 40 : health > 0.2 ? 80 : health > 0.1 ? 100 : 150;
    case 'crushgrip': return Math.max(1, (120 * defender.hp) / defender.stats.hp);
    case 'hardpress': return Math.max(1, (100 * defender.hp) / defender.stats.hp);
    case 'lowkick': case 'grassknot': {
      const weight = weightOf(defender);
      return [200, 100, 50, 25, 10].reduce((power, limit, index) => power || (weight >= limit ? [120, 100, 80, 60, 40][index] : 0), 0) || 20;
    }
    case 'heavyslam': case 'heatcrash': {
      const ratio = weightOf(attacker) / weightOf(defender);
      return ratio >= 5 ? 120 : ratio >= 4 ? 100 : ratio >= 3 ? 80 : ratio >= 2 ? 60 : 40;
    }
    case 'gyroball': return Math.min(150, (25 * speedOf(defender, state)) / speedOf(attacker, state) + 1);
    case 'electroball': {
      const ratio = speedOf(attacker, state) / speedOf(defender, state);
      return ratio >= 4 ? 150 : ratio >= 3 ? 120 : ratio >= 2 ? 80 : ratio >= 1 ? 60 : 40;
    }
    case 'storedpower': case 'powertrip': return 20 * (1 + positive(attacker.boosts));
    case 'acrobatics': return attacker.item ? 55 : 110;
    case 'hex': case 'infernalparade': return move.basePower * (defender.status ? 2 : 1);
    case 'facade': return attacker.status && attacker.status !== 'slp' ? 140 : 70;
    case 'venoshock': return ['psn', 'tox'].includes(defender.status) ? 130 : 65;
    case 'knockoff': return defender.item ? 97.5 : 65;
    case 'weatherball': return weatherOf(state, attacker) ? 100 : 50;
    case 'tripleaxel': return 40;
    case 'watershuriken': return 15;
    default: return move.basePower || 60;
  }
}

function typeOf(move, attacker, state) {
  if (move.id === 'weatherball') return { sunnyday: 'fire', raindance: 'water', sandstorm: 'rock', snowscape: 'ice' }[weatherOf(state, attacker)] ?? 'normal';
  const type = move.type.toLowerCase();
  return type === 'normal' && CHANGES_NORMAL[attacker.ability] ? CHANGES_NORMAL[attacker.ability] : type;
}

function estimate(moveId, attacker, defender, state) {
  const move = dex.moves.get(moveId);
  if (move.category === 'Status') return 0;
  const type = typeOf(move, attacker, state);
  const defenderAbility = attacker.ability === 'moldbreaker' ? null : defender.ability;
  let effectiveness = type === move.type.toLowerCase() ? matchup(moveId, defender.types) : typeMultiplier(title(type), defender.types.map(title));
  // Scrappy and the like: Normal and Fighting moves reach Ghosts.
  if (!effectiveness && attacker.ability === 'scrappy' && ['normal', 'fighting'].includes(type)) effectiveness = matchup(moveId, defender.types.filter((entry) => entry !== 'ghost'));
  if (!effectiveness) return 0;
  if (IMMUNE[defenderAbility] === type || (type === 'ground' && defender.item === 'airballoon')) return 0;
  if (defenderAbility === 'soundproof' && move.flags.sound) return 0;
  if (defenderAbility === 'bulletproof' && move.flags.bullet) return 0;
  if (defenderAbility === 'purifyingsalt' && type === 'ghost') effectiveness *= 0.5;
  if (move.priority > 0 && (['queenlymajesty', 'dazzling', 'armortail'].includes(defenderAbility) || (hasField(state, 'psychicterrain') && isGrounded(defender)))) return 0;
  if (moveId === 'dreameater' && defender.status !== 'slp') return 0;
  if (moveId === 'snore' && attacker.status !== 'slp') return 0;
  if (['counter', 'mirrorcoat', 'metalburst', 'comeuppance', 'spitup', 'fling', 'endeavor', 'beatup'].includes(moveId)) return 0;
  if (moveId === 'superfang') return defender.hp / 2;
  if (moveId === 'finalgambit') return attacker.hp;
  if (move.damage === 'level') return 50;
  if (move.ohko) return defenderAbility === 'sturdy' ? 0 : defender.hp;

  const physical = move.category === 'Physical';
  const attackStat = moveId === 'bodypress' ? 'def' : physical ? 'atk' : 'spa';
  const source = moveId === 'foulplay' ? defender : attacker;
  const ignoresBoosts = defenderAbility === 'unaware';
  let attack = source.stats[attackStat] * (ignoresBoosts ? 1 : stage(source.boosts[attackStat]));
  const defenseStat = physical || move.overrideDefensiveStat === 'def' ? 'def' : 'spd';
  let defense = defender.stats[defenseStat] * (attacker.ability === 'unaware' || move.ignoreDefensive ? 1 : stage(defender.boosts[defenseStat]));

  const weather = weatherOf(state, attacker);
  if (['hugepower', 'purepower'].includes(attacker.ability) && physical) attack *= 2;
  if (attacker.ability === 'guts' && attacker.status && physical) attack *= 1.5;
  if (attacker.ability === 'hustle' && physical) attack *= 1.5;
  if (attacker.ability === 'solarpower' && weather === 'sunnyday' && !physical) attack *= 1.5;
  if (attacker.ability === 'toxicboost' && ['psn', 'tox'].includes(attacker.status) && physical) attack *= 2;
  if (attacker.item === 'choiceband' && physical) attack *= 1.5;
  if (attacker.item === 'choicespecs' && !physical) attack *= 1.5;
  if (attacker.item === 'lightball' && dex.species.get(attacker.species).baseSpecies === 'Pikachu') attack *= 2;
  if (defender.item === 'assaultvest' && defenseStat === 'spd') defense *= 1.5;
  if (defenderAbility === 'furcoat' && physical) defense *= 2;
  if (defenderAbility === 'marvelscale' && defender.status && physical) defense *= 1.5;
  if (state.weather?.id === 'sandstorm' && defender.types.includes('rock') && defenseStat === 'spd') defense *= 1.5;
  if (state.weather?.id === 'snowscape' && defender.types.includes('ice') && defenseStat === 'def') defense *= 1.5;

  let power = powerOf(move, attacker, defender, state);
  if (attacker.ability === 'technician' && power <= 60) power *= 1.5;
  const [flag, boost] = FLAG_BOOSTS[attacker.ability] ?? [];
  if (flag && move.flags[flag]) power *= boost;
  power *= TYPE_BOOSTS[attacker.ability]?.[type] ?? 1;
  if (PINCH[attacker.ability] === type && attacker.hp <= attacker.stats.hp / 3) power *= 1.5;
  if (CHANGES_NORMAL[attacker.ability] && move.type === 'Normal') power *= 1.2;
  if (attacker.ability === 'sheerforce' && (move.secondary || move.secondaries)) power *= 1.3;
  if (attacker.ability === 'reckless' && (move.recoil || move.hasCrashDamage)) power *= 1.2;
  if (TYPE_ITEMS[attacker.item] === type) power *= 1.2;
  if (attacker.item === 'muscleband' && physical) power *= 1.1;
  if (attacker.item === 'wiseglasses' && !physical) power *= 1.1;
  if (Object.entries(TERRAIN_TYPES).some(([id, boosted]) => boosted === type && hasField(state, id)) && isGrounded(attacker)) power *= 1.3;
  if (type === 'dragon' && hasField(state, 'mistyterrain') && isGrounded(defender)) power *= 0.5;
  const hits = Array.isArray(move.multihit) ? (attacker.ability === 'skilllink' ? move.multihit[1] : 3) : move.multihit ?? 1;

  let damage = ((22 * power * attack) / defense / 50 + 2) * hits;
  if (weather === 'sunnyday') damage *= type === 'fire' ? 1.5 : type === 'water' ? 0.5 : 1;
  if (weather === 'raindance') damage *= type === 'water' ? 1.5 : type === 'fire' ? 0.5 : 1;
  if (move.willCrit) damage *= ['shellarmor', 'battlearmor'].includes(defenderAbility) ? 1 : 1.5;
  if (attacker.types.includes(type) || ['protean', 'libero'].includes(attacker.ability)) damage *= attacker.ability === 'adaptability' ? 2 : 1.5;
  if (attacker.status === 'brn' && physical && attacker.ability !== 'guts' && moveId !== 'facade') damage *= 0.5;
  if (attacker.ability === 'parentalbond' && hits === 1) damage *= 1.25;
  if (attacker.item === 'lifeorb') damage *= 1.3;
  if (attacker.item === 'expertbelt' && effectiveness > 1) damage *= 1.2;
  damage *= RESISTS[defenderAbility]?.[type] ?? 1;
  if (['filter', 'solidrock'].includes(defenderAbility) && effectiveness > 1) damage *= 0.75;
  if (defenderAbility === 'multiscale' && defender.hp >= defender.stats.hp) damage *= 0.5;
  if (defenderAbility === 'icescales' && !physical) damage *= 0.5;
  if (['auraguard', 'fluffy'].includes(defenderAbility) && move.flags.contact) damage *= 0.5;
  return damage * effectiveness * 0.925;
}

module.exports = { estimate, speedOf, hasField, isGrounded, title };
