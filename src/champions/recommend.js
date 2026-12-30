const { dex } = require('./dex');
const { CHANGES_NORMAL, typeMultiplier } = require('./matchup');
const { RANKING, commonSet } = require('./usage');

/**
 * A playable default for every species: the start of the team editor, and the
 * teams of the "pick for me" button and the CPU. For the species used most it
 * is what most players have in common (usage.js). For the others it is worked
 * out from the numbers of the regulation, around the item most of them hold.
 */

// Moves that cost a turn, the user's life or its type, need a partner or a
// set-up, or work only once; a generated team cannot count on them.
const AVOID = new Set([
  'focuspunch', 'dreameater', 'lastresort', 'futuresight', 'doomdesire', 'skyattack', 'solarblade',
  'explosion', 'selfdestruct', 'mistyexplosion', 'finalgambit', 'memento', 'synchronoise', 'burnup', 'doubleshock',
  'belch', 'steelroller', 'snore', 'spitup', 'counter', 'mirrorcoat', 'metalburst', 'comeuppance', 'beatup', 'endeavor',
  'fling', 'naturalgift', 'upperhand', 'suckerpunch', 'fakeout', 'firstimpression', 'uproar',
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
// Hits that go first, to finish what is left of an opponent.
const PRIORITY = ['extremespeed', 'suckerpunch', 'grassyglide', 'bulletpunch', 'aquajet', 'iceshard', 'shadowsneak', 'machpunch', 'accelerock', 'jetpunch', 'quickattack', 'vacuumwave'];
// Leaves for another Pokémon after hitting.
const PIVOT = ['uturn', 'voltswitch', 'flipturn'];
const CHOICE = new Set(['choiceband', 'choicespecs', 'choicescarf']);
const ONLY_ATTACKS = new Set([...CHOICE, 'assaultvest']);
// Items that make a status condition of one's own worth having, and for whom.
const ORBS = {
  toxicorb: ['poisonheal', 'toxicboost', 'guts', 'quickfeet'],
  flameorb: ['guts', 'marvelscale', 'flareboost', 'quickfeet'],
};
const SCREENS = ['auroraveil', 'reflect', 'lightscreen'];
// Forms that depend on one move: it changes them back, or brings them in again.
const KEY_MOVES = { aegislash: 'kingsshield', palafin: 'flipturn' };
const KEY_ITEMS = { pikachu: 'lightball', farfetchd: 'leek', sirfetchd: 'leek' };

// The first of these a species has is used unless another one makes its
// attacks clearly stronger; otherwise its first listed ability.
const GOOD_ABILITIES = [
  'imposter', 'poisonheal', 'toxicboost', 'supremeoverlord', 'unburden', 'stamina', 'speedboost', 'multiscale', 'disguise', 'protean', 'libero', 'intimidate', 'galewings', 'roughskin', 'moldbreaker',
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

function moveValue(move, type, { types, ability, fast, choice }) {
  const power = totalPower(move, ability);
  if (AVOID.has(move.id) || move.ohko || move.flags.charge || move.flags.recharge || power < (ability === 'technician' ? 40 : 50)) return 0;
  if (NEEDS_HEALTH.has(move.id) && !fast) return 0;
  const accuracy = move.accuracy === true || ability === 'noguard' ? 1 : Math.min(1, (move.accuracy / 100) * (ability === 'compoundeyes' ? 1.3 : 1));
  const stab = types.includes(type);
  // It hits with the attack of its target, which only pays off for a dark type.
  if (move.id === 'foulplay' && !stab) return 0;
  let value = Math.min(power, 130) * accuracy ** 1.5;
  if (type !== move.type) value *= 1.2;
  if (stab) value *= 1.5;
  value *= ABILITY_POWER[ability]?.({ move, type, stab, hit: move.basePower }) ?? 1;
  const drops = Object.values(move.self?.boosts ?? {}).filter((stages) => stages < 0);
  if (drops.length > 0) value *= ability === 'contrary' ? 1.4 : drops.some((stages) => stages < -1) && !choice ? 0.7 : 0.85;
  if (move.priority > 0) value *= 1.2;
  if (move.id === 'knockoff') value *= 1.35; // half again as strong against an item, and it takes it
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

const spread = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value > 0));

/**
 * @param {string} [megaId] the form to build for, if the Pokémon will Mega Evolve
 * @param {string} [stone] the Mega Stone that brings it there
 */
function recommendSet(speciesId, data, megaId, stone) {
  const { moves: learnable, abilities } = data.species[speciesId];
  const common = commonSet(stone ?? speciesId);
  if (common) {
    const { items, ...set } = common;
    if (!abilities.includes(set.ability)) set.ability = GOOD_ABILITIES.find((id) => abilities.includes(id)) ?? abilities[0];
    return stone ? set : { ...set, items };
  }

  const { types, baseStats: { atk, spa, spe, hp, def, spd } } = dex.species.get(megaId ?? speciesId);
  const moveList = learnable.map((id) => dex.moves.get(id));
  const opponents = Object.values(data.species).map((entry) => entry.types.map(title));
  const held = megaId ? null : RANKING.find(({ species }) => species === speciesId)?.item;
  const orbAbility = ORBS[held]?.find((id) => abilities.includes(id));
  const usualItem = held === 'mega' || data.items[held]?.mega || (ORBS[held] && !orbAbility) ? null : held;
  const choice = CHOICE.has(usualItem);
  const onlyAttacks = ONLY_ATTACKS.has(usualItem);
  const fast = spe >= 60;

  const categories = { choiceband: ['Physical'], choicespecs: ['Special'] }[usualItem] ?? (orbAbility === 'guts' || orbAbility === 'toxicboost' ? ['Physical'] : ['Physical', 'Special']);
  const plan = (ability) => categories.map((category) => {
    const { picked, total } = chooseAttacks({ types, ability, choice, fast: spe >= 90 }, category, moveList, opponents);
    // Squared, so that the better stat decides unless its moves are much worse.
    return { ability, category, picked, total, strength: total * (category === 'Physical' ? atk : spa) ** 2 };
  }).sort((a, b) => b.strength - a.strength)[0];

  const usual = orbAbility ?? GOOD_ABILITIES.find((id) => abilities.includes(id)) ?? abilities[0];
  let chosen = plan(megaId ? data.megas[megaId].ability : usual);
  if (!megaId && !orbAbility) {
    for (const ability of abilities) {
      const other = plan(ability);
      if (other.strength > chosen.strength * 1.12) chosen = other;
    }
  }
  const physical = chosen.category === 'Physical';
  const stat = physical ? 'atk' : 'spa';
  const power = (physical ? atk : spa) * (['hugepower', 'purepower'].includes(chosen.ability) ? 2 : 1);
  const bulky = !choice && (power < 90 || (!fast && hp + def + spd > 260));
  // Takes hits rather than dealing them: weak, but sturdy or able to recover.
  const recovers = RECOVERY.some((id) => learnable.includes(id));
  const wall = !onlyAttacks && !megaId && !orbAbility && (['leftovers', 'rockyhelmet', 'sitrusberry'].includes(usualItem) || power < 90) &&
    power <= 100 && hp + def + spd >= (recovers ? 240 : 270);

  const attacks = chosen.picked.map(({ move }) => move.id);
  const own = (id) => types.includes(dex.moves.get(id).type) || id === 'extremespeed';
  const canUse = (id) => learnable.includes(id) && !attacks.includes(id);
  const quick = PRIORITY.find((id) => canUse(id) && own(id) && (dex.moves.get(id).category === 'Physical') === physical);
  const pivot = PIVOT.find((id) => canUse(id) && (own(id) || (dex.moves.get(id).category === 'Physical') === physical));
  const boost = BOOSTS[stat].find(canUse);
  const screens = usualItem === 'lightclay' ? SCREENS.filter((id) => learnable.includes(id)).slice(0, learnable.includes('auroraveil') ? 1 : 2) : [];

  let moves;
  if (onlyAttacks) moves = [...attacks, quick && !choice ? quick : pivot, pivot, quick];
  else if (screens.length > 0) moves = [...screens, attacks[0], ...['taunt', 'encore', 'partingshot', 'uturn', 'thunderwave', 'stealthrock'].filter(canUse), ...attacks];
  else if (usualItem === 'whiteherb' && canUse('shellsmash')) moves = ['shellsmash', ...attacks];
  else if (wall) moves = [...attacks.slice(0, quick || pivot ? 1 : 2), ...RECOVERY.filter(canUse).slice(0, 1), ...SUPPORT.filter(canUse).slice(0, recovers ? 2 : 3), pivot];
  else if (orbAbility) moves = ['facade', attacks[0], quick, attacks[1], attacks[2]];
  else if (physical && quick && spe < 110) moves = [...attacks.slice(0, 2), quick, boost ?? attacks[2]];
  else {
    const extras = bulky ? [...RECOVERY, ...SUPPORT, ...BOOSTS[stat]] : [...BOOSTS[stat], ...RECOVERY, ...SUPPORT];
    if (bulky && physical && !fast && !types.includes('Ghost')) extras.splice(RECOVERY.length, 0, 'curse');
    moves = [...attacks, ...extras];
  }
  if (KEY_MOVES[speciesId]) moves.splice(3, 0, KEY_MOVES[speciesId]);
  const known = (id) => id && learnable.includes(id);
  // Filled up with what else it does well; Ditto, for one, has nothing more.
  const more = moveList.filter(({ category }) => category === chosen.category)
    .map((move) => ({ id: move.id, value: moveValue(move, move.type, { types, ability: chosen.ability, choice, fast: spe >= 90 }) }))
    .filter(({ value }) => value > 0).sort((a, b) => b.value - a.value).map(({ id }) => id);
  const others = [...attacks, ...(onlyAttacks ? more : [...RECOVERY, ...SUPPORT, ...more]), ...learnable];
  moves = [...new Set([...moves.filter(known), ...others.filter(known)])].slice(0, 4);

  const speedy = !wall && ((fast && !bulky) || choice) && usualItem !== 'assaultvest';
  let nature = speedy && spe >= 80 ? (physical ? 'jolly' : 'timid') : (physical ? 'adamant' : 'modest');
  let points = speedy ? { [stat]: 32, spe: 32, hp: 2 } : { hp: 32, [stat]: 32, spd: 2 };
  if (wall) {
    // The better side of its body is made better still.
    const side = def >= spd ? 'def' : 'spd';
    nature = side === 'def' ? (physical ? 'impish' : 'bold') : (physical ? 'careful' : 'calm');
    points = { hp: 32, [side]: 32, [side === 'def' ? 'spd' : 'def']: 2 };
  }
  // Ditto copies everything but the HP of what it meets.
  if (chosen.ability === 'imposter') { nature = 'bold'; points = { hp: 32, def: 32, spd: 2 }; }
  const set = { ability: megaId ? usual : chosen.ability, nature, points: spread(points), moves };
  if (megaId) return set;
  const typeItem = TYPE_ITEMS[chosen.picked[0]?.type.toLowerCase()];
  const rest = onlyAttacks ? [physical ? 'choiceband' : 'choicespecs', 'choicescarf', 'lifeorb', typeItem]
    : wall ? ['leftovers', 'rockyhelmet', 'sitrusberry'] : bulky ? ['leftovers', 'sitrusberry', typeItem] : ['lifeorb', 'focussash', typeItem, 'sitrusberry'];
  const items = orbAbility ? [usualItem] : [KEY_ITEMS[speciesId], usualItem, ...rest];
  return { ...set, items: [...new Set(items)].filter((id) => id && data.items[id]).slice(0, 4) };
}

module.exports = { recommendSet };
