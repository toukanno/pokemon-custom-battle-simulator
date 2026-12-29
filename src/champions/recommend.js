const { dex } = require('./dex');

// Moves that cost a turn, the user's life, or need a partner or a set-up that
// a generated team cannot count on.
const AVOID = new Set([
  'focuspunch', 'dreameater', 'lastresort', 'futuresight', 'doomdesire', 'skyattack', 'solarblade',
  'explosion', 'selfdestruct', 'mistyexplosion', 'finalgambit', 'memento', 'synchronoise', 'burnup',
  'belch', 'steelroller', 'snore', 'spitup', 'counter', 'mirrorcoat', 'metalburst', 'comeuppance',
  'fling', 'naturalgift', 'poltergeist', 'upperhand', 'suckerpunch',
]);

const BOOSTS = {
  atk: ['dragondance', 'swordsdance', 'bulkup', 'curse'],
  spa: ['nastyplot', 'calmmind', 'quiverdance', 'tailglow'],
};
const RECOVERY = ['recover', 'roost', 'slackoff', 'softboiled', 'milkdrink', 'synthesis', 'moonlight', 'morningsun', 'shoreup', 'strengthsap'];
const SUPPORT = ['stealthrock', 'willowisp', 'thunderwave', 'spikes', 'toxic', 'yawn', 'protect'];

// The first of these a species has is used; otherwise its first listed ability.
const GOOD_ABILITIES = [
  'hugepower', 'purepower', 'adaptability', 'speedboost', 'multiscale', 'disguise', 'protean', 'libero',
  'intimidate', 'roughskin', 'sheerforce', 'technician', 'toughclaws', 'strongjaw', 'moldbreaker', 'guts',
  'drought', 'drizzle', 'sandstream', 'snowwarning', 'magicguard', 'regenerator', 'unaware', 'thickfat',
  'flashfire', 'waterabsorb', 'voltabsorb', 'sapsipper', 'lightningrod', 'stormdrain', 'levitate', 'sturdy',
  'magicbounce', 'naturalcure', 'innerfocus', 'static', 'flamebody',
];

const TYPE_ITEMS = {
  normal: 'silkscarf', fire: 'charcoal', water: 'mysticwater', electric: 'magnet', grass: 'miracleseed',
  ice: 'nevermeltice', fighting: 'blackbelt', poison: 'poisonbarb', ground: 'softsand', flying: 'sharpbeak',
  psychic: 'twistedspoon', bug: 'silverpowder', rock: 'hardstone', ghost: 'spelltag', dragon: 'dragonfang',
  dark: 'blackglasses', steel: 'metalcoat', fairy: 'fairyfeather',
};

function moveValue(move, types, physical) {
  if (AVOID.has(move.id) || move.ohko || move.flags.charge || move.flags.recharge || move.basePower < 50) return 0;
  if ((move.category === 'Physical') !== physical) return 0;
  const accuracy = move.accuracy === true ? 1 : move.accuracy / 100;
  let value = Math.min(move.basePower, 130) * accuracy ** 1.5;
  if (types.includes(move.type)) value *= 1.5;
  if (move.self?.boosts && Object.values(move.self.boosts).some((stages) => stages < -1)) value *= 0.75;
  if (move.recoil || move.mindBlownRecoil || move.hasCrashDamage) value *= 0.9;
  if (move.self?.volatileStatus === 'lockedmove') value *= 0.5;
  return value;
}

/**
 * A playable default for a species: used for the "pick for me" button, for the
 * CPU's teams, and as the starting point of the team editor. It is a heuristic,
 * not a copy of any published set.
 */
function recommendSet(speciesId, data) {
  const species = dex.species.get(speciesId);
  const { moves: learnable, abilities } = data.species[speciesId];
  const { atk, spa, spe, hp, def, spd } = species.baseStats;

  const attacks = (physical) => {
    const picked = [];
    const pool = learnable.map((id) => dex.moves.get(id))
      .map((move) => ({ move, value: moveValue(move, species.types, physical) }))
      .filter(({ value }) => value > 0)
      .sort((a, b) => b.value - a.value);
    for (const { move, value } of pool) {
      if (picked.length === 3) break;
      if (!picked.some((entry) => entry.move.type === move.type)) picked.push({ move, value });
    }
    return picked;
  };
  const strength = (list, stat) => list.reduce((sum, { value }) => sum + value, 0) * stat;
  const physicalAttacks = attacks(true);
  const specialAttacks = attacks(false);
  const physical = strength(physicalAttacks, atk) >= strength(specialAttacks, spa);
  const chosen = physical ? physicalAttacks : specialAttacks;
  const stat = physical ? 'atk' : 'spa';
  const bulky = Math.max(atk, spa) < 90 || (spe < 60 && hp + def + spd > 260);

  const moves = chosen.map(({ move }) => move.id);
  const extras = bulky ? [...RECOVERY, ...SUPPORT, ...BOOSTS[stat]] : [...BOOSTS[stat], ...RECOVERY, ...SUPPORT];
  for (const id of [...extras, ...learnable]) {
    if (moves.length === 4) break;
    if (learnable.includes(id) && !moves.includes(id)) moves.push(id);
  }

  let nature;
  if (bulky) nature = physical ? 'adamant' : 'modest';
  else if (spe >= 80) nature = physical ? 'jolly' : 'timid';
  else nature = physical ? 'adamant' : 'modest';
  const points = bulky ? { hp: 32, [stat]: 32, spd: 2 } : { [stat]: 32, spe: 32, hp: 2 };

  const items = bulky
    ? ['leftovers', 'sitrusberry', TYPE_ITEMS[chosen[0]?.move.type.toLowerCase()]]
    : ['lifeorb', 'focussash', TYPE_ITEMS[chosen[0]?.move.type.toLowerCase()], 'sitrusberry'];
  const ability = GOOD_ABILITIES.find((id) => abilities.includes(id)) ?? abilities[0];
  return { ability, nature, points, moves, items: items.filter((id) => id && data.items[id]) };
}

module.exports = { recommendSet };
