const { dex } = require('./dex');
const data = require('./data.json');
const { matchup, typeMultiplier } = require('./matchup');
const { shuffle, PICK_SIZE } = require('./team');

/**
 * The CPU's choices. It sees what a human in its seat would: its own team, and
 * of the player's only what the battle log has shown it (`table.logs.p2`).
 * Choices are stored in the match, so they needn't be reproducible.
 */

// How often the CPU skips thinking and picks anything it can do.
const CARELESS_RATES = { easy: 1, normal: 0.4, hard: 0 };
const DIFFICULTIES = Object.keys(CARELESS_RATES);
const DEFAULT_DIFFICULTY = 'normal';

const isDifficulty = (value) => DIFFICULTIES.includes(value);
const pick = (list, random) => list[Math.floor(random() * list.length)];
const title = (type) => type[0].toUpperCase() + type.slice(1);
const stage = (value = 0) => (value >= 0 ? (2 + value) / 2 : 2 / (2 - value));

/** Guesses the stats of a Pokémon from its species, as if points were spread evenly. */
function guess(pokemon) {
  const [hp, ...rest] = (data.species[pokemon.species] ?? data.megas[pokemon.species])?.stats ?? Object.values(dex.species.get(pokemon.species).baseStats);
  const stats = Object.fromEntries(['atk', 'def', 'spa', 'spd', 'spe'].map((stat, index) => [stat, rest[index] + 20 + 13]));
  return { stats: { hp: hp + 75 + 13, ...stats } };
}

/** What the CPU knows about one of its own Pokémon. */
function own(pokemon, seen) {
  return {
    types: pokemon.types.map((type) => type.toLowerCase()), stats: { hp: pokemon.maxhp, ...pokemon.storedStats },
    hp: pokemon.hp, status: pokemon.status, boosts: pokemon.boosts, item: pokemon.item, ability: pokemon.ability,
    moves: pokemon.moveSlots.filter((slot) => slot.pp > 0 && !slot.disabled).map((slot) => slot.id), effects: seen?.effects ?? [],
  };
}

function foe(pokemon) {
  const { stats } = guess(pokemon);
  return { ...pokemon, stats, hp: Math.ceil((stats.hp * pokemon.hp) / pokemon.maxHp) };
}

const IMMUNE_ABILITIES = {
  levitate: 'ground', eartheater: 'ground', flashfire: 'fire', wellbakedbody: 'fire', waterabsorb: 'water', stormdrain: 'water',
  dryskin: 'water', voltabsorb: 'electric', lightningrod: 'electric', motordrive: 'electric', sapsipper: 'grass',
};

/** Average damage of a move, near enough to rank choices. */
function estimate(moveId, attacker, defender, state) {
  const move = dex.moves.get(moveId);
  if (move.category === 'Status') return 0;
  const type = move.type.toLowerCase();
  const effectiveness = matchup(moveId, defender.types);
  if (!effectiveness || IMMUNE_ABILITIES[defender.ability] === type) return 0;
  if (move.damage === 'level') return 50;
  if (move.ohko) return defender.hp * 0.2;

  const physical = move.category === 'Physical';
  const attack = attacker.stats[physical ? 'atk' : 'spa'] * stage(attacker.boosts[physical ? 'atk' : 'spa']);
  const againstDefense = physical || move.overrideDefensiveStat === 'def';
  const defense = defender.stats[againstDefense ? 'def' : 'spd'] * stage(defender.boosts[againstDefense ? 'def' : 'spd']);
  const hits = Array.isArray(move.multihit) ? 3 : move.multihit ?? 1;
  let power = (move.basePower || 60) * hits;
  if (attacker.ability === 'technician' && move.basePower <= 60) power *= 1.5;
  if (moveId === 'facade' && attacker.status) power *= 2;
  if (state.weather?.id === 'sunnyday') power *= type === 'fire' ? 1.5 : type === 'water' ? 0.5 : 1;
  if (state.weather?.id === 'raindance') power *= type === 'water' ? 1.5 : type === 'fire' ? 0.5 : 1;

  let damage = (22 * power * attack) / defense / 50 + 2;
  if (attacker.types.includes(type)) damage *= attacker.ability === 'adaptability' ? 2 : 1.5;
  if (['hugepower', 'purepower'].includes(attacker.ability) && physical) damage *= 2;
  if (attacker.status === 'brn' && physical && attacker.ability !== 'guts' && moveId !== 'facade') damage *= 0.5;
  if (attacker.item === 'lifeorb') damage *= 1.3;
  if (attacker.item === 'choiceband' && physical) damage *= 1.5;
  if (attacker.item === 'choicespecs' && !physical) damage *= 1.5;
  if (defender.ability === 'multiscale' && defender.hp === defender.stats.hp) damage *= 0.5;
  return damage * effectiveness * 0.925;
}

const speedOf = (pokemon) => pokemon.stats.spe * stage(pokemon.boosts?.spe) *
  (pokemon.status === 'par' ? 0.5 : 1) * (pokemon.item === 'choicescarf' ? 1.5 : 1);

/** The most the player's Pokémon is likely to do: seen moves, or its own types. */
function threat(attacker, defender, state) {
  const seen = (attacker.moves ?? []).map((id) => estimate(id, attacker, defender, state));
  const unseen = seen.length >= 4 ? [] : attacker.types.map((type) => {
    const strongest = Math.max(attacker.stats.atk * stage(attacker.boosts.atk) / defender.stats.def, attacker.stats.spa * stage(attacker.boosts.spa) / defender.stats.spd);
    if (IMMUNE_ABILITIES[defender.ability] === type) return 0;
    return ((22 * 85 * strongest) / 50 + 2) * 1.5 * typeMultiplier(title(type), defender.types.map(title)) * 0.925;
  });
  return Math.max(0, ...seen, ...unseen);
}

const HAZARDS = { stealthrock: 1, spikes: 3, toxicspikes: 2, stickyweb: 1 };

function scoreStatusMove(moveId, me, enemy, table, danger) {
  const move = dex.moves.get(moveId);
  const { state } = table.logs.p2;
  const health = me.hp / me.stats.hp;
  const bench = table.logs.p2.state.opponent.team.length;
  if (move.heal || ['rest', 'synthesis', 'moonlight', 'morningsun', 'shoreup', 'strengthsap'].includes(moveId)) {
    return health < 0.55 && danger < me.stats.hp * 0.5 ? 95 : 0;
  }
  if (HAZARDS[moveId]) {
    const layers = state.opponent.conditions.find(({ id }) => id === moveId);
    return bench > 1 && !layers && danger < me.hp ? 55 : 0;
  }
  if (move.status) {
    if (enemy.status || enemy.effects.some(({ id }) => id === 'substitute')) return 0;
    if (move.flags.powder && enemy.types.includes('grass')) return 0;
    if (!dex.getImmunity(move.status, enemy.types.map(title))) return 0;
    if (move.status === 'par' && moveId === 'thunderwave' && enemy.types.includes('ground')) return 0;
    const accuracy = move.accuracy === true ? 1 : move.accuracy / 100;
    const worth = { slp: 85, brn: enemy.stats.atk > enemy.stats.spa ? 70 : 35, par: speedOf(enemy) > speedOf(me) ? 65 : 35, tox: 60, psn: 40 }[move.status] ?? 30;
    return worth * accuracy;
  }
  const boosts = move.boosts && move.target === 'self' ? move.boosts : move.self?.boosts;
  if (boosts) {
    const raised = Object.entries(boosts).filter(([stat, amount]) => amount > 0 && (me.boosts[stat] ?? 0) < 2);
    if (!raised.length || danger > me.hp * 0.6) return 0;
    return 60 + raised.reduce((sum, [, amount]) => sum + amount * 6, 0);
  }
  if (moveId === 'yawn') return enemy.status || enemy.effects.some(({ id }) => id === 'yawn') ? 0 : 50;
  if (moveId === 'leechseed') return enemy.types.includes('grass') || enemy.effects.some(({ id }) => id === 'leechseed') ? 0 : 45;
  if (move.stallingMove) return ['brn', 'psn', 'tox'].includes(enemy.status) && !me.effects.some(({ id }) => id === 'stall') ? 25 : 2;
  return 5;
}

/** How good it would be to have `me` out against `enemy`, from about -1 to 2. */
function standing(me, enemy, state) {
  const deals = Math.max(0, ...me.moves.map((id) => estimate(id, me, enemy, state))) / Math.max(1, enemy.hp);
  const takes = threat(enemy, me, state) / Math.max(1, me.hp);
  const faster = speedOf(me) > speedOf(enemy) ? 0.25 : 0;
  return Math.min(deals, 1.5) - Math.min(takes, 1.5) + faster;
}

function chooseTeam(table, careless, random) {
  const { pokemon } = table.side('p2');
  const indexes = pokemon.map((_, index) => index);
  if (careless) return `team ${shuffle(indexes, random).slice(0, PICK_SIZE).map((index) => index + 1).join('')}`;
  const { state } = table.logs.p2;
  const enemies = state.opponent.team.map((entry) => foe({ ...entry, boosts: {}, effects: [], moves: [] }));
  const scores = pokemon.map((entry, index) => {
    const me = own(entry);
    const mega = data.items[entry.item]?.mega ? 0.4 : 0;
    return { index, score: enemies.reduce((sum, enemy) => sum + standing(me, enemy, state), 0) / enemies.length + mega + random() * 0.15 };
  });
  return `team ${scores.sort((a, b) => b.score - a.score).slice(0, PICK_SIZE).map(({ index }) => index + 1).join('')}`;
}

function choose(table, difficulty, random = Math.random) {
  const request = table.request('p2');
  const careless = random() < CARELESS_RATES[difficulty];
  if (request.teamPreview) return chooseTeam(table, careless, random);

  const side = table.side('p2');
  const { state } = table.logs.p2;
  const reviving = request.side.pokemon.some((pokemon) => pokemon.reviving);
  const [current] = side.active;
  const bench = side.pokemon.map((pokemon, index) => ({ pokemon, slot: index + 1 }))
    .filter(({ pokemon }) => (reviving ? pokemon.fainted : !pokemon.fainted && pokemon !== current));
  const shown = state.opponent.team[state.opponent.active];
  const enemy = shown && !shown.fainted ? foe(shown) : null;
  const best = () => bench.map((entry) => ({ ...entry, score: enemy ? standing(own(entry.pokemon), enemy, state) : 0 }))
    .sort((a, b) => b.score - a.score)[0];

  if (request.forceSwitch) return `switch ${careless || reviving ? pick(bench, random).slot : best().slot}`;

  const [active] = request.active;
  const usable = active.moves.filter((move) => !move.disabled);
  // Mega Evolution costs nothing, so even the easy CPU uses it sooner or later.
  const mega = active.canMegaEvo && (!careless || random() < 0.5) ? ' mega' : '';
  if (careless || !enemy) return `move ${pick(usable, random).id}${mega}`;

  const me = own(current, state.player.team[state.player.active]);
  const danger = threat(enemy, me, state);
  const ranked = usable.map(({ id }) => {
    const move = dex.moves.get(id);
    if (move.category === 'Status') return { id, score: scoreStatusMove(id, me, enemy, table, danger) };
    const damage = estimate(id, me, enemy, state);
    const accuracy = move.accuracy === true ? 1 : move.accuracy / 100;
    let score = Math.min(1.2, damage / Math.max(1, enemy.hp)) * 100 * accuracy;
    if (damage >= enemy.hp) score += 40 * accuracy;
    // A quick move that finishes the job beats trading blows with a faster foe.
    if (move.priority > 0 && damage >= enemy.hp && speedOf(enemy) > speedOf(me)) score += 40;
    if (move.selfSwitch && bench.length) score += 5;
    if (move.priority > 0 && ['fakeout', 'firstimpression'].includes(id) && current.activeMoveActions > 0) score = 0;
    if (move.selfdestruct) score *= 0.4;
    return { id, score };
  }).sort((a, b) => b.score - a.score);

  if (bench.length && !active.trapped && !active.maybeTrapped) {
    const candidate = best();
    const now = standing(me, enemy, state);
    const losing = danger >= me.hp && speedOf(enemy) > speedOf(me) && me.hp / me.stats.hp > 0.4;
    if ((ranked[0].score <= 12 || (losing && ranked[0].score < 100)) && candidate.score > now + 0.35) return `switch ${candidate.slot}`;
  }
  return `move ${ranked[0].id}${mega}`;
}

module.exports = { DIFFICULTIES, DEFAULT_DIFFICULTY, isDifficulty, choose, estimate };
