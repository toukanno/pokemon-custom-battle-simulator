const { dex } = require('./dex');
const { CHANGES_NORMAL, typeMultiplier } = require('./matchup');

// Moves that cost a turn, the user's life, or need a partner or a set-up that
// a generated team cannot count on.
const AVOID = new Set([
  'focuspunch', 'dreameater', 'lastresort', 'futuresight', 'doomdesire', 'skyattack', 'solarblade',
  'explosion', 'selfdestruct', 'mistyexplosion', 'finalgambit', 'memento', 'synchronoise', 'burnup',
  'belch', 'steelroller', 'snore', 'spitup', 'counter', 'mirrorcoat', 'metalburst', 'comeuppance',
  'fling', 'naturalgift', 'foulplay', 'poltergeist', 'upperhand', 'suckerpunch',
]);

const BOOSTS = {
  atk: ['dragondance', 'swordsdance', 'bulkup', 'curse'],
  spa: ['nastyplot', 'calmmind', 'quiverdance', 'tailglow'],
};
const RECOVERY = ['recover', 'roost', 'slackoff', 'softboiled', 'milkdrink', 'synthesis', 'moonlight', 'morningsun', 'shoreup', 'strengthsap'];
const SUPPORT = ['stealthrock', 'willowisp', 'thunderwave', 'spikes', 'toxic', 'yawn', 'protect'];

// The first of these a species has is used; otherwise its first listed ability.
const GOOD_ABILITIES = [
  'hugepower', 'purepower', 'galewings', 'imposter', 'pixilate', 'aerilate', 'refrigerate', 'adaptability', 'speedboost', 'multiscale', 'disguise', 'protean', 'libero',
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

const title = (type) => type[0].toUpperCase() + type.slice(1);

function moveValue(move, type, types, physical) {
  if (AVOID.has(move.id) || move.ohko || move.flags.charge || move.flags.recharge || move.basePower < 50) return 0;
  if ((move.category === 'Physical') !== physical) return 0;
  const accuracy = move.accuracy === true ? 1 : move.accuracy / 100;
  let value = Math.min(move.basePower, 130) * accuracy ** 1.5;
  if (type !== move.type) value *= 1.2;
  if (types.includes(type)) value *= 1.5;
  if (move.self?.boosts && Object.values(move.self.boosts).some((stages) => stages < -1)) value *= 0.75;
  if (move.recoil || move.hasCrashDamage) value *= 0.85;
  if (move.mindBlownRecoil) value *= 0.5;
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

  const ability = GOOD_ABILITIES.find((id) => abilities.includes(id)) ?? abilities[0];
  const changed = CHANGES_NORMAL[ability];
  const typeOf = (move) => (move.type === 'Normal' && changed ? title(changed) : move.type);
  const attacks = (physical) => {
    const picked = [];
    let pool = learnable.map((id) => dex.moves.get(id))
      .map((move) => ({ move, type: typeOf(move), value: moveValue(move, typeOf(move), species.types, physical) }))
      .filter(({ value }) => value > 0);
    // Against each opponent the best move counts, so every pick adds what the others lack.
    const opponents = Object.values(data.species).map(({ types }) => types.map(title));
    const best = opponents.map(() => 0);
    while (picked.length < 3 && pool.length > 0) {
      const hits = pool.map(({ type, value }) => opponents.map((types, i) => Math.max(best[i], value * typeMultiplier(type, types))));
      const gains = hits.map((hit) => hit.reduce((sum, value) => sum + value, 0));
      const top = gains.indexOf(Math.max(...gains));
      picked.push(pool[top]);
      hits[top].forEach((value, i) => { best[i] = value; });
      pool = pool.filter(({ type }) => type !== picked.at(-1).type);
    }
    return { picked, total: best.reduce((sum, value) => sum + value, 0) };
  };
  // Squared, so that the better stat decides unless its moves are much worse.
  const strength = ({ total }, stat) => total * stat ** 2;
  const physicalAttacks = attacks(true);
  const specialAttacks = attacks(false);
  const attack = ['hugepower', 'purepower'].includes(ability) ? atk * 2 : atk;
  const physical = strength(physicalAttacks, attack) >= strength(specialAttacks, spa);
  const chosen = (physical ? physicalAttacks : specialAttacks).picked;
  const stat = physical ? 'atk' : 'spa';
  const bulky = Math.max(attack, spa) < 90 || (spe < 60 && hp + def + spd > 260);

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
    ? ['leftovers', 'sitrusberry', TYPE_ITEMS[chosen[0]?.type.toLowerCase()]]
    : ['lifeorb', 'focussash', TYPE_ITEMS[chosen[0]?.type.toLowerCase()], 'sitrusberry'];
  return { ability, nature, points, moves, items: items.filter((id) => id && data.items[id]) };
}

module.exports = { recommendSet };
