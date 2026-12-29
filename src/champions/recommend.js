const { dex } = require('./dex');
const { CHANGES_NORMAL, typeMultiplier } = require('./matchup');

/**
 * A playable default for every species: the start of the team editor, and the
 * teams of the "pick for me" button and the CPU. It is worked out from the
 * numbers of the regulation, not copied from any published set.
 */

// Moves that cost a turn, the user's life or its type, need a partner or a
// set-up, or work only once; a generated team cannot count on them.
const AVOID = new Set([
  'focuspunch', 'dreameater', 'lastresort', 'futuresight', 'doomdesire', 'skyattack', 'solarblade',
  'explosion', 'selfdestruct', 'mistyexplosion', 'finalgambit', 'memento', 'synchronoise', 'burnup', 'doubleshock',
  'belch', 'steelroller', 'snore', 'spitup', 'counter', 'mirrorcoat', 'metalburst', 'comeuppance', 'beatup', 'endeavor',
  'fling', 'naturalgift', 'foulplay', 'upperhand', 'suckerpunch', 'fakeout', 'firstimpression', 'uproar',
  'beakblast', 'steelbeam', 'gigatonhammer', 'round', 'snaptrap',
]);
// Strong only while the user has all its HP, so it has to move first.
const NEEDS_HEALTH = new Set(['eruption', 'waterspout', 'dragonenergy']);

const BOOSTS = {
  atk: ['dragondance', 'swordsdance', 'bulkup'],
  spa: ['quiverdance', 'nastyplot', 'calmmind', 'tailglow'],
};
const RECOVERY = ['recover', 'roost', 'slackoff', 'softboiled', 'milkdrink', 'synthesis', 'moonlight', 'morningsun', 'shoreup', 'strengthsap'];
const SUPPORT = ['stealthrock', 'willowisp', 'thunderwave', 'spikes', 'toxic', 'yawn', 'protect'];
// Forms that depend on one move: it changes them back, or brings them in again.
const KEY_MOVES = { aegislash: 'kingsshield', palafin: 'flipturn' };
const KEY_ITEMS = { pikachu: 'lightball', farfetchd: 'leek', sirfetchd: 'leek' };

// The first of these a species has is used unless another one makes its
// attacks clearly stronger; otherwise its first listed ability.
const GOOD_ABILITIES = [
  'imposter', 'speedboost', 'multiscale', 'disguise', 'protean', 'libero', 'intimidate', 'galewings', 'roughskin', 'moldbreaker',
  'drought', 'drizzle', 'sandstream', 'snowwarning', 'electricsurge', 'grassysurge', 'psychicsurge',
  'magicguard', 'regenerator', 'unaware', 'fluffy', 'furcoat', 'thickfat', 'prankster',
  'flashfire', 'waterabsorb', 'voltabsorb', 'sapsipper', 'lightningrod', 'stormdrain', 'levitate', 'sturdy',
  'magicbounce', 'naturalcure', 'innerfocus', 'static', 'flamebody',
];

// How much stronger an ability makes a move the user would pick.
const ABILITY_POWER = {
  technician: ({ hit }) => (hit <= 60 ? 1.5 : 1),
  sheerforce: ({ move }) => (move.secondaries && !move.hasSheerForce ? 1.3 : 1),
  toughclaws: ({ move }) => (move.flags.contact ? 1.3 : 1),
  strongjaw: ({ move }) => (move.flags.bite ? 1.5 : 1),
  ironfist: ({ move }) => (move.flags.punch ? 1.2 : 1),
  sharpness: ({ move }) => (move.flags.slicing ? 1.5 : 1),
  megalauncher: ({ move }) => (move.flags.pulse ? 1.5 : 1),
  punkrock: ({ move }) => (move.flags.sound ? 1.3 : 1),
  reckless: ({ move }) => (move.recoil || move.hasCrashDamage ? 1.2 : 1),
  waterbubble: ({ type }) => (type === 'Water' ? 2 : 1),
  transistor: ({ type }) => (type === 'Electric' ? 1.3 : 1),
  dragonsmaw: ({ type }) => (type === 'Dragon' ? 1.5 : 1),
  steelyspirit: ({ type }) => (type === 'Steel' ? 1.5 : 1),
  firemane: ({ type }) => (type === 'Fire' ? 1.5 : 1),
  hugepower: ({ move }) => (move.category === 'Physical' ? 2 : 1),
  purepower: ({ move }) => (move.category === 'Physical' ? 2 : 1),
  hustle: ({ move }) => (move.category === 'Physical' ? 1.2 : 1),
  adaptability: ({ stab }) => (stab ? 4 / 3 : 1),
};

const TYPE_ITEMS = {
  normal: 'silkscarf', fire: 'charcoal', water: 'mysticwater', electric: 'magnet', grass: 'miracleseed',
  ice: 'nevermeltice', fighting: 'blackbelt', poison: 'poisonbarb', ground: 'softsand', flying: 'sharpbeak',
  psychic: 'twistedspoon', bug: 'silverpowder', rock: 'hardstone', ghost: 'spelltag', dragon: 'dragonfang',
  dark: 'blackglasses', steel: 'metalcoat', fairy: 'fairyfeather',
};

const title = (type) => type[0].toUpperCase() + type.slice(1);

/** The power of all hits together, as many as land on average. */
function totalPower(move, ability) {
  if (move.id === 'tripleaxel') return 100;
  if (move.id === 'populationbomb') return 20 * 6;
  if (!move.multihit) return move.basePower;
  return move.basePower * (Array.isArray(move.multihit) ? (ability === 'skilllink' ? 5 : 3) : move.multihit);
}

function moveValue(move, type, { types, ability, fast }) {
  const power = totalPower(move, ability);
  if (AVOID.has(move.id) || move.ohko || move.flags.charge || move.flags.recharge || power < (ability === 'technician' ? 40 : 50)) return 0;
  if (NEEDS_HEALTH.has(move.id) && !fast) return 0;
  const accuracy = move.accuracy === true || ability === 'noguard' ? 1 : Math.min(1, (move.accuracy / 100) * (ability === 'compoundeyes' ? 1.3 : 1));
  const stab = types.includes(type);
  let value = Math.min(power, 130) * accuracy ** 1.5;
  if (type !== move.type) value *= 1.2;
  if (stab) value *= 1.5;
  value *= ABILITY_POWER[ability]?.({ move, type, stab, hit: move.basePower }) ?? 1;
  const drops = Object.values(move.self?.boosts ?? {}).filter((stages) => stages < 0);
  if (drops.length > 0) value *= ability === 'contrary' ? 1.4 : drops.some((stages) => stages < -1) ? 0.7 : 0.8;
  if (move.priority > 0) value *= 1.2;
  if (move.recoil || move.hasCrashDamage) value *= ability === 'rockhead' ? 1 : 0.85;
  if (move.self?.volatileStatus === 'lockedmove') value *= 0.5;
  return value;
}

/** The three attacks that together do most to the Pokémon of the regulation. */
function chooseAttacks(user, category, moves, opponents) {
  const picked = [];
  const best = opponents.map(() => 0);
  let pool = moves.filter((move) => move.category === category).map((move) => {
    const type = move.type === 'Normal' && CHANGES_NORMAL[user.ability] && !['weatherball', 'terrainpulse'].includes(move.id) ? title(CHANGES_NORMAL[user.ability]) : move.type;
    return { move, type, value: moveValue(move, type, user) };
  }).filter(({ value }) => value > 0);
  while (picked.length < 3 && pool.length > 0) {
    // The first is of the user's own type if it has a good one.
    const own = picked.length === 0 ? pool.filter(({ type, value }) => user.types.includes(type) && value >= 75) : [];
    const choices = own.length > 0 ? own : pool;
    // Against each opponent the best move counts, so every pick adds what the others lack.
    const hits = choices.map(({ type, value }) => opponents.map((types, i) => Math.max(best[i], value * typeMultiplier(type, types))));
    const gains = hits.map((hit) => hit.reduce((sum, value) => sum + value, 0));
    const top = gains.indexOf(Math.max(...gains));
    picked.push(choices[top]);
    hits[top].forEach((value, i) => { best[i] = value; });
    pool = pool.filter(({ type }) => type !== picked.at(-1).type);
  }
  return { picked, total: best.reduce((sum, value) => sum + value, 0) };
}

/** @param {string} [megaId] the form to build for, if the Pokémon will Mega Evolve */
function recommendSet(speciesId, data, megaId) {
  const { moves: learnable, abilities } = data.species[speciesId];
  const { types, baseStats: { atk, spa, spe, hp, def, spd } } = dex.species.get(megaId ?? speciesId);
  const moveList = learnable.map((id) => dex.moves.get(id));
  const opponents = Object.values(data.species).map((entry) => entry.types.map(title));
  const fast = spe >= 60;

  const plan = (ability) => ['Physical', 'Special'].map((category) => {
    const { picked, total } = chooseAttacks({ types, ability, fast: spe >= 90 }, category, moveList, opponents);
    // Squared, so that the better stat decides unless its moves are much worse.
    return { ability, category, picked, total, strength: total * (category === 'Physical' ? atk : spa) ** 2 };
  }).sort((a, b) => b.strength - a.strength)[0];

  const usual = GOOD_ABILITIES.find((id) => abilities.includes(id)) ?? abilities[0];
  let chosen = plan(megaId ? data.megas[megaId].ability : usual);
  if (!megaId) {
    for (const ability of abilities) {
      const other = plan(ability);
      if (other.strength > chosen.strength * 1.12) chosen = other;
    }
  }
  const physical = chosen.category === 'Physical';
  const stat = physical ? 'atk' : 'spa';
  const power = (physical ? atk : spa) * (['hugepower', 'purepower'].includes(chosen.ability) ? 2 : 1);
  const bulky = power < 90 || (!fast && hp + def + spd > 260);

  const boosts = BOOSTS[stat];
  const moves = chosen.picked.map(({ move }) => move.id);
  const extras = bulky ? [...RECOVERY, ...SUPPORT, ...boosts] : [...boosts, ...RECOVERY, ...SUPPORT];
  if (bulky && physical && !fast && !types.includes('Ghost')) extras.splice(RECOVERY.length, 0, 'curse');
  if (KEY_MOVES[speciesId]) extras.unshift(KEY_MOVES[speciesId]);
  for (const id of [...extras, ...learnable]) {
    if (moves.length === 4) break;
    if (learnable.includes(id) && !moves.includes(id) && !AVOID.has(id)) moves.push(id);
  }
  // Ditto, for example, has fewer moves than it could use.
  for (const id of learnable) if (moves.length < Math.min(4, learnable.length) && !moves.includes(id)) moves.push(id);

  const speedy = fast && !bulky;
  const nature = speedy && spe >= 80 ? (physical ? 'jolly' : 'timid') : (physical ? 'adamant' : 'modest');
  const points = speedy ? { [stat]: 32, spe: 32, hp: 2 } : { hp: 32, [stat]: 32, spd: 2 };
  const typeItem = TYPE_ITEMS[chosen.picked[0]?.type.toLowerCase()];
  const items = [KEY_ITEMS[speciesId], ...(bulky ? ['leftovers', 'sitrusberry', typeItem] : ['lifeorb', 'focussash', typeItem, 'sitrusberry'])];
  const set = { ability: megaId ? usual : chosen.ability, nature, points, moves };
  return megaId ? set : { ...set, items: items.filter((id) => id && data.items[id]) };
}

module.exports = { recommendSet };
