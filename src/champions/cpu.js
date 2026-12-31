const { dex } = require('./dex');
const { all: data } = require('./catalog');
const { ONLY_WEAKNESSES, isBlocked, typeMultiplier } = require('./matchup');
const { estimate, speedOf, hasField, isGrounded, title } = require('./estimate');
const { shuffle, PICK_SIZE } = require('./team');

/**
 * The CPU's choices. It sees what a human in its seat would: its own team, and
 * of the player's only what the battle log has shown it (`table.logs.p2`).
 * Choices are stored in the match, so they needn't be reproducible.
 *
 * It plays each option forward as a race: both sides keep using their best
 * move until one faints. How much HP each side lost is what the option is worth.
 */

// How often the CPU skips thinking and picks anything it can do.
const CARELESS_RATES = { easy: 1, normal: 0.4, hard: 0 };
const DIFFICULTIES = Object.keys(CARELESS_RATES);
const DEFAULT_DIFFICULTY = 'normal';

const RACE_TURNS = 6;
const KNOCKOUT = 0.25; // what a faint is worth on top of the HP lost
const SWITCH_COST = 0.3; // giving up a turn, and being read

const isDifficulty = (value) => DIFFICULTIES.includes(value);
const pick = (list, random) => list[Math.floor(random() * list.length)];
const clampStage = (value) => Math.max(-6, Math.min(6, value));
const hasEffect = (pokemon, id) => pokemon.effects.some((effect) => effect.id === id);

const CHOICE_ITEMS = new Set(['choiceband', 'choicespecs', 'choicescarf']);
const RECOVERY = new Set(['synthesis', 'moonlight', 'morningsun', 'shoreup', 'strengthsap']);
const HAZARDS = { stealthrock: 1, spikes: 3, toxicspikes: 2, stickyweb: 1 };
const WEATHER_SETTERS = { orichalcumpulse: 'sunnyday', drought: 'sunnyday', drizzle: 'raindance', sandstream: 'sandstorm', snowwarning: 'snowscape' };
const TERRAIN_SETTERS = { hadronengine: 'electricterrain', mistysurge: 'mistyterrain', electricsurge: 'electricterrain', grassysurge: 'grassyterrain', psychicsurge: 'psychicterrain' };
const STATUS_IMMUNE = {
  brn: ['waterveil', 'waterbubble', 'thermalexchange', 'purifyingsalt'], par: ['limber', 'purifyingsalt'], slp: ['insomnia', 'vitalspirit', 'sweetveil', 'purifyingsalt'],
  psn: ['immunity', 'purifyingsalt'], tox: ['immunity', 'purifyingsalt'],
};

// ---- What the CPU knows about each Pokémon ----

/** One of its own. If it can still Mega Evolve, it is judged by its Mega form. */
function own(pokemon, seen, megaAvailable) {
  const tera = pokemon.terastallized?.toLowerCase();
  const types = pokemon.types.map((type) => type.toLowerCase());
  const base = {
    species: pokemon.species.id, types: tera && tera !== 'stellar' ? [tera] : types, ...(tera && { tera, baseTypes: types }), stats: { hp: pokemon.maxhp, ...pokemon.storedStats },
    hp: pokemon.hp, status: pokemon.status || null, boosts: { ...pokemon.boosts }, item: pokemon.item || null, ability: pokemon.ability,
    moves: pokemon.moveSlots.filter((slot) => slot.pp > 0 && !slot.disabled).map((slot) => slot.id), effects: seen?.effects ?? [],
  };
  const form = megaAvailable && data.items[pokemon.item]?.mega?.[pokemon.baseSpecies.id];
  if (!form) return base;
  const species = dex.species.get(form);
  const { hp, ...stats } = pokemon.battle.spreadModify(species.baseStats, pokemon.set);
  return { ...base, species: form, types: species.types.map((type) => type.toLowerCase()), stats: { hp: base.stats.hp, ...stats }, ability: data.megas[form].ability };
}

/** One of the player's, with the usual spread guessed: its better attack and, unless it is slow, Speed. */
function foe(pokemon) {
  const known = data.species[pokemon.species] ?? data.megas[pokemon.species];
  const chosen = pokemon.own?.species === pokemon.species ? pokemon.own.baseStats : null;
  const [hp, atk, def, spa, spd, spe] = chosen ?? known?.stats ?? Object.values(dex.species.get(pokemon.species).baseStats);
  const quick = spe >= 60;
  const stats = {
    hp: hp === 1 ? 1 : hp + 75 + (quick ? 4 : 32), atk: atk + 20 + (atk >= spa ? 32 : 0), def: def + 20, spa: spa + 20 + (spa > atk ? 32 : 0), spd: spd + 20,
    spe: Math.floor((spe + 20 + (quick ? 32 : 0)) * (quick ? 1.05 : 1)),
  };
  // An ability is known without being seen if the species has no other.
  const ability = pokemon.ability ?? (known?.abilities?.length === 1 ? known.abilities[0] : null);
  return { ...pokemon, stats, ability, hp: Math.max(pokemon.fainted ? 0 : 1, Math.round((stats.hp * pokemon.hp) / pokemon.maxHp)) };
}

/** The field after a Pokémon with this ability has come out. */
function fieldWith(state, ability) {
  if (WEATHER_SETTERS[ability]) return { ...state, weather: { id: WEATHER_SETTERS[ability] } };
  if (TERRAIN_SETTERS[ability]) return { ...state, fields: [...state.fields.filter(({ id }) => !id.endsWith('terrain')), { id: TERRAIN_SETTERS[ability] }] };
  return state;
}

// ---- The race ----

const accuracyOf = (move, attacker, defender, state) => {
  if (move.accuracy === true || [attacker.ability, defender.ability].includes('noguard')) return 1;
  if (['thunder', 'hurricane'].includes(move.id) && state.weather?.id === 'raindance') return 1;
  if (move.id === 'blizzard' && state.weather?.id === 'snowscape') return 1;
  const stages = clampStage((attacker.boosts.accuracy ?? 0) - (defender.boosts.evasion ?? 0));
  const factor = (stages >= 0 ? (3 + stages) / 3 : 3 / (3 - stages)) * (attacker.ability === 'compoundeyes' ? 1.3 : 1) * (attacker.item === 'widelens' ? 1.1 : 1);
  return Math.min(1, (move.accuracy / 100) * factor);
};

/** How much of its damage a move really deals per turn it takes. */
function tempo(move, attacker, state) {
  if (move.flags.recharge) return 0.55;
  if (move.flags.charge) {
    const quick = attacker.item === 'powerherb' || (['solarbeam', 'solarblade'].includes(move.id) && (attacker.ability === 'megasol' || state.weather?.id === 'sunnyday')) ||
      (move.id === 'electroshot' && state.weather?.id === 'raindance');
    return quick ? 1 : 0.5;
  }
  if (['focuspunch', 'lastresort', 'futuresight', 'belch'].includes(move.id)) return 0.2;
  if (['suckerpunch', 'thunderclap', 'upperhand'].includes(move.id)) return 0.75;
  if (move.mindBlownRecoil) return 0.4; // half its HP each time
  if (['fakeout', 'firstimpression'].includes(move.id)) return 0;
  return 1;
}

const goesFirst = (move, pokemon, state) => move.priority > 0 ||
  (pokemon.ability === 'galewings' && move.type === 'Flying' && pokemon.hp === pokemon.stats.hp) ||
  (move.id === 'grassyglide' && hasField(state, 'grassyterrain') && isGrounded(pokemon, state));

/** The best attack for a long exchange, and the best one that goes first. */
function bestAttacks(attacker, defender, state) {
  let steady = 0;
  let quick = 0;
  for (const id of attacker.moves) {
    const move = dex.moves.get(id);
    const damage = estimate(id, attacker, defender, state) * accuracyOf(move, attacker, defender, state) * tempo(move, attacker, state);
    steady = Math.max(steady, damage * (move.selfdestruct ? 0.3 : 1));
    if (goesFirst(move, attacker, state)) quick = Math.max(quick, damage);
  }
  return { steady, quick };
}

const stage = (value = 0) => (value >= 0 ? (2 + value) / 2 : 2 / (2 - value));

/** What the player's Pokémon is likely to do: moves seen so far, or typical attacks while some are unseen. */
function threats(attacker, defender, state) {
  const { steady, quick } = bestAttacks(attacker, defender, state);
  if (attacker.moves.length >= 4) return { steady, quick };
  const physical = (attacker.stats.atk * stage(attacker.boosts.atk) * (attacker.status === 'brn' ? 0.5 : 1)) / (defender.stats.def * stage(defender.boosts.def));
  const special = (attacker.stats.spa * stage(attacker.boosts.spa)) / (defender.stats.spd * stage(defender.boosts.spd));
  // Anything may carry a neutral 85-power move of another type.
  const other = (22 * 85 * Math.max(physical, special)) / 50 + 2;
  const typical = attacker.types.map((type) => 0.95 * estimate(TYPICAL_MOVES[type][physical > special ? 0 : 1], attacker, defender, state));
  return { steady: Math.max(steady, other, ...typical), quick };
}

// A usual attack of each type, physical and special.
const TYPICAL_MOVES = {
  normal: ['bodyslam', 'hypervoice'], fire: ['flareblitz', 'flamethrower'], water: ['liquidation', 'surf'], electric: ['wildcharge', 'thunderbolt'],
  grass: ['seedbomb', 'energyball'], ice: ['iciclecrash', 'icebeam'], fighting: ['closecombat', 'aurasphere'], poison: ['poisonjab', 'sludgebomb'],
  ground: ['earthquake', 'earthpower'], flying: ['bravebird', 'airslash'], psychic: ['zenheadbutt', 'psychic'], bug: ['xscissor', 'bugbuzz'],
  rock: ['stoneedge', 'powergem'], ghost: ['shadowclaw', 'shadowball'], dragon: ['dragonclaw', 'dragonpulse'], dark: ['crunch', 'darkpulse'],
  steel: ['ironhead', 'flashcannon'], fairy: ['playrough', 'moonblast'],
};

/** HP a Pokémon loses (or, below zero, gains) at the end of a turn. */
function residual(pokemon, state) {
  if (pokemon.ability === 'magicguard') return pokemon.item === 'leftovers' ? -pokemon.stats.hp / 16 : 0;
  const { types, ability, status, item, stats } = pokemon;
  let share = 0;
  if (status === 'brn') share += 1 / 16;
  if (['psn', 'tox'].includes(status)) share += ability === 'poisonheal' ? -1 / 8 : status === 'tox' ? 1 / 6 : 1 / 8;
  if (hasEffect(pokemon, 'leechseed')) share += 1 / 8;
  if (hasEffect(pokemon, 'saltcure')) share += types.includes('water') || types.includes('steel') ? 1 / 8 : 1 / 16;
  if (state.weather?.id === 'sandstorm' && !types.some((type) => ['rock', 'ground', 'steel'].includes(type)) && !['sandveil', 'sandrush', 'sandforce', 'overcoat'].includes(ability)) share += 1 / 16;
  if (item === 'leftovers') share -= 1 / 16;
  // Paid with every attack, which in these exchanges is every turn.
  if (item === 'lifeorb' && ability !== 'sheerforce') share += 1 / 10;
  if (hasEffect(pokemon, 'aquaring') || hasEffect(pokemon, 'ingrain')) share -= 1 / 16;
  if (hasField(state, 'grassyterrain') && isGrounded(pokemon, state)) share -= 1 / 16;
  return share * stats.hp;
}

const lost = (before, after, pokemon) => (before - Math.max(0, after)) / pokemon.stats.hp;

/**
 * Plays on from here with both sides attacking, and returns how much better it
 * goes for `me`: HP the enemy loses minus HP I lose, as shares of a full bar.
 * `idle` counts turns a side can't act, for example while asleep.
 */
function race(me, enemy, context, { myIdle = 0, enemyIdle = 0 } = {}) {
  const { state } = context;
  const mine = bestAttacks(me, enemy, state);
  const theirs = threats(enemy, me, state);
  const reversed = hasField(state, 'trickroom') ? -1 : 1;
  const faster = (speedOf(me, state, state.player.conditions) - speedOf(enemy, state, state.opponent.conditions)) * reversed > 0;
  const [myResidual, enemyResidual] = [residual(me, state), residual(enemy, state)];
  const screen = context.screen ?? 1;
  let { hp } = me;
  let enemyHp = enemy.hp;
  // A Focus Sash or Sturdy leaves one HP once.
  let saved = (me.item === 'focussash' || me.ability === 'sturdy') && me.hp === me.stats.hp;

  const attack = () => { if (myIdle > 0) myIdle -= 1; else enemyHp -= me.status === 'par' ? mine.steady * 0.875 : mine.steady; };
  const suffer = () => {
    if (enemyIdle > 0) { enemyIdle -= 1; return; }
    hp -= theirs.steady * screen * (enemy.status === 'par' ? 0.875 : 1);
    if (hp <= 0 && saved) hp = 1;
    saved = false;
  };
  for (let turn = 0; turn < RACE_TURNS && hp > 0 && enemyHp > 0; turn += 1) {
    const first = mine.quick >= enemyHp ? theirs.quick < hp || faster : theirs.quick >= hp ? false : faster;
    if (first) { attack(); if (enemyHp > 0) suffer(); } else { suffer(); if (hp > 0) attack(); }
    if (hp > 0) hp = Math.min(me.stats.hp, hp - myResidual);
    if (enemyHp > 0) enemyHp = Math.min(enemy.stats.hp, enemyHp - enemyResidual);
  }
  let value = lost(enemy.hp, enemyHp, enemy) - lost(me.hp, hp, me);
  if (enemyHp <= 0) value += KNOCKOUT;
  if (hp <= 0) value -= KNOCKOUT;
  return value;
}

// ---- What each choice is worth ----

const withBoosts = (pokemon, boosts) => {
  const factor = pokemon.ability === 'contrary' ? -1 : 1;
  const next = { ...pokemon.boosts };
  for (const [stat, stages] of Object.entries(boosts)) next[stat] = clampStage((next[stat] ?? 0) + stages * factor);
  return { ...pokemon, boosts: next };
};
const withEffect = (pokemon, id) => ({ ...pokemon, effects: [...pokemon.effects, { id }] });

/** How many Pokémon a side still has behind the one that is out. */
const reservesOf = (side) => PICK_SIZE - 1 - side.team.filter((entry, index) => entry.fainted && index !== side.active).length;

/** Whether a status condition could take hold, as far as the CPU knows. */
function canStatus(status, enemy, me, state, move) {
  if (enemy.status || hasEffect(enemy, 'substitute') || state.opponent.conditions.some(({ id }) => id === 'safeguard')) return false;
  if (STATUS_IMMUNE[status].includes(enemy.ability) || enemy.ability === 'goodasgold') return false;
  if (hasField(state, 'mistyterrain') && isGrounded(enemy, state)) return false;
  if (status === 'slp' && hasField(state, 'electricterrain') && isGrounded(enemy, state)) return false;
  if (move.flags.powder && (enemy.types.includes('grass') || enemy.ability === 'overcoat')) return false;
  if (move.id === 'thunderwave' && enemy.types.includes('ground')) return false;
  if (me.ability === 'corrosion' && ['psn', 'tox'].includes(status)) return true;
  return Boolean(dex.getImmunity(status, enemy.types.map(title)));
}

/**
 * The first turn of a status move, then the race. `exchange(me, enemy, options)`
 * plays that turn with the enemy attacking and carries on from there.
 */
function statusValue(id, me, enemy, context, exchange) {
  const move = dex.moves.get(id);
  const { state } = context;
  const accuracy = accuracyOf(move, me, enemy, state);
  const wasted = () => exchange(me, enemy) - 0.05;
  const either = (value) => accuracy * value + (1 - accuracy) * wasted();
  const blocked = move.target !== 'self' && enemy.ability === 'magicbounce' && move.flags.reflectable;
  if (blocked) return wasted() - 0.1;

  if (id === 'rest') return me.hp === me.stats.hp || me.status === 'slp' ? wasted() : exchange(me, enemy, { heal: 1, cure: true, myIdle: 2 });
  if (id === 'strengthsap') return either(exchange(me, withBoosts(enemy, { atk: -1 }), { heal: (enemy.stats.atk * stage(enemy.boosts.atk)) / me.stats.hp }));
  if (move.heal || RECOVERY.has(id)) return me.hp > me.stats.hp * 0.65 ? wasted() - 0.2 : exchange(me, enemy, { heal: 0.5 });
  if (HAZARDS[id]) {
    const layers = state.opponent.conditions.find((condition) => condition.id === id)?.layers ?? (state.opponent.conditions.some((condition) => condition.id === id) ? 1 : 0);
    const reserves = reservesOf(state.opponent);
    return layers >= HAZARDS[id] || reserves <= 0 ? wasted() : exchange(me, enemy) + reserves * (id === 'stealthrock' ? 0.16 : 0.12);
  }
  if (move.status) {
    if (!canStatus(move.status, enemy, me, state, move)) return wasted();
    // Sleep costs the enemy one or two actions, and a little more by forcing a switch.
    return either(exchange(me, { ...enemy, status: move.status }, move.status === 'slp' ? { enemyIdle: 1.7 } : {}) + (move.status === 'slp' ? 0.1 : 0));
  }
  if (id === 'yawn') return enemy.status || hasEffect(enemy, 'yawn') || !canStatus('slp', enemy, me, state, move) ? wasted() : exchange(me, enemy, { sleepLater: true }) + 0.05;
  if (id === 'leechseed') return enemy.types.includes('grass') || hasEffect(enemy, 'leechseed') || hasEffect(enemy, 'substitute') ? wasted() : either(exchange(withEffect(me, 'aquaring'), withEffect(enemy, 'leechseed')));
  if (move.stallingMove) return hasEffect(me, 'stall') || context.guarded ? -2 : exchange(me, enemy, { guard: true }) - 0.08;
  if (['reflect', 'lightscreen', 'auroraveil'].includes(id)) {
    const usable = !state.player.conditions.some((condition) => condition.id === id) && (id !== 'auroraveil' || state.weather?.id === 'snowscape');
    const covers = id === 'auroraveil' || (id === 'reflect') === (enemy.stats.atk >= enemy.stats.spa);
    return usable && covers ? exchange(me, enemy, { screen: 0.55 }) + 0.1 : wasted();
  }
  if (id === 'tailwind') return state.player.conditions.some((condition) => condition.id === id) ? wasted() : exchange(me, enemy, { state: { ...state, player: { ...state.player, conditions: [...state.player.conditions, { id }] } } });
  if (id === 'trickroom') {
    const fields = hasField(state, id) ? state.fields.filter((field) => field.id !== id) : [...state.fields, { id }];
    return exchange(me, enemy, { state: { ...state, fields } });
  }
  if (move.weather) {
    const weather = move.weather.toLowerCase();
    return state.weather?.id === weather ? wasted() : exchange(me, enemy, { state: { ...state, weather: { id: weather } } });
  }
  if (move.terrain) return hasField(state, move.terrain) ? wasted() : exchange(me, enemy, { state: { ...state, fields: [...state.fields.filter((field) => !field.id.endsWith('terrain')), { id: move.terrain }] } });
  if (id === 'bellydrum') return me.hp > me.stats.hp / 2 ? exchange(withBoosts({ ...me, hp: me.hp - Math.floor(me.stats.hp / 2) }, { atk: 12 }), enemy) : wasted();
  if (id === 'curse' && me.types.includes('ghost')) return wasted();
  const boosts = id === 'curse' ? { atk: 1, def: 1, spe: -1 } : ['adjacentAllyOrSelf', 'self', 'allies'].includes(move.target) ? move.boosts ?? move.self?.boosts : null;
  if (boosts) return exchange(withBoosts(me, id === 'growth' && state.weather?.id === 'sunnyday' ? { atk: 2, spa: 2 } : boosts), enemy);
  if (move.boosts && move.target !== 'self') {
    if (['clearbody', 'whitesmoke', 'goodasgold'].includes(enemy.ability)) return wasted();
    return either(exchange(me, withBoosts(enemy, move.boosts)));
  }
  if (['haze', 'clearsmog', 'roar', 'whirlwind', 'dragontail', 'topsyturvy'].includes(id)) {
    const raised = Object.values(enemy.boosts).reduce((sum, value) => sum + Math.max(0, value), 0);
    if (raised > 0) return exchange(me, { ...enemy, boosts: {} });
    // Whoever is dragged in takes the hazards.
    const hazards = state.opponent.conditions.filter((condition) => ['stealthrock', 'spikes', 'toxicspikes'].includes(condition.id)).length;
    return ['roar', 'whirlwind'].includes(id) && hazards > 0 && reservesOf(state.opponent) > 0 ? wasted() + 0.12 * hazards : wasted();
  }
  if (id === 'painsplit') {
    const even = (me.hp + enemy.hp) / 2;
    return exchange({ ...me, hp: Math.min(me.stats.hp, even) }, { ...enemy, hp: Math.min(enemy.stats.hp, even) }) + (even - me.hp) / me.stats.hp + (enemy.hp - even) / enemy.stats.hp;
  }
  const first = goesFirst(move, me, state) || (me.ability === 'prankster' && !enemy.types.includes('dark')) ||
    (speedOf(me, state, state.player.conditions) > speedOf(enemy, state, state.opponent.conditions)) !== hasField(state, 'trickroom');
  if (id === 'encore') {
    // Two free turns if the enemy has to repeat something harmless.
    const last = context.enemyMove && dex.moves.get(context.enemyMove);
    return first && last?.category === 'Status' && !hasEffect(enemy, 'encore') ? exchange(me, enemy, { enemyIdle: 3 }) + 0.05 : wasted();
  }
  if (id === 'trick' || id === 'switcheroo') {
    const useful = CHOICE_ITEMS.has(me.item) && !CHOICE_ITEMS.has(enemy.item) && enemy.ability !== 'stickyhold' && !hasEffect(enemy, 'substitute') && !data.items[enemy.item]?.mega;
    // It weakens a wall most, whose turns are spent on other things than attacks.
    return useful ? wasted() + 0.2 + (enemy.moves.some((entry) => dex.moves.get(entry).category === 'Status') ? 0.3 : 0) : wasted();
  }
  // It fails when used twice in a row.
  if (id === 'destinybond') return first && context.ownMove !== id && me.hp <= threats(enemy, me, state).steady ? 0.15 : wasted() - 0.1;
  if (id === 'substitute') {
    // Worth its quarter while something else wears the enemy down.
    if (me.hp <= me.stats.hp / 4 || hasEffect(me, 'substitute') || residual(enemy, state) <= 0) return wasted() - 0.1;
    return exchange({ ...me, hp: me.hp - me.stats.hp / 4 }, enemy, { guard: first }) + 0.15;
  }
  if (id === 'wish') return me.hp > me.stats.hp * 0.7 ? wasted() - 0.05 : exchange(me, enemy, { heal: 0.4 });
  if (id === 'taunt') return hasEffect(enemy, 'taunt') || !enemy.moves.some((entry) => dex.moves.get(entry).category === 'Status') ? wasted() : exchange(me, enemy) + 0.15;
  return wasted();
}

/** Values every move the CPU could use this turn against the Pokémon in front of it. */
function rankMoves(ids, me, enemy, context, bench) {
  const { state } = context;
  const reversed = hasField(state, 'trickroom') ? -1 : 1;

  /** One turn in which I don't attack, or have attacked for `dealt` already, then the race. */
  const exchange = (nextMe, nextEnemy, options = {}) => {
    const { heal = 0, cure, myIdle = 0, enemyIdle = 0, guard, sleepLater, dealt = 0, first: forcedFirst, state: nextState = state, screen } = options;
    const next = { ...context, state: nextState, screen: screen ?? context.screen };
    const first = forcedFirst ?? (speedOf(me, state, state.player.conditions) - speedOf(enemy, state, state.opponent.conditions)) * reversed > 0;
    // What the enemy does this turn meets the new situation only if I went first.
    const hit = guard || enemyIdle >= 1 && first ? 0 : (first ? threats(nextEnemy, nextMe, nextState).steady : threats(enemy, me, state).steady) * (first ? screen ?? 1 : 1);
    let enemyHp = nextEnemy.hp;
    let { hp } = nextMe;
    if (first) {
      enemyHp -= dealt;
      hp = Math.min(me.stats.hp, hp + heal * me.stats.hp);
      if (enemyHp > 0) hp -= hit;
    } else {
      hp -= hit;
      if (hp > 0) {
        enemyHp -= dealt;
        hp = Math.min(me.stats.hp, hp + heal * me.stats.hp);
      }
    }
    const saved = (me.item === 'focussash' || me.ability === 'sturdy') && me.hp === me.stats.hp && hp <= 0 && heal >= 0;
    if (saved) {
      hp = 1;
      if (!first) enemyHp -= dealt;
    }
    let value = lost(enemy.hp, enemyHp, enemy) - lost(me.hp, hp, me);
    if (enemyHp <= 0) return value + KNOCKOUT + 0.05 - (hp <= 0 ? KNOCKOUT : 0);
    if (hp <= 0) return value - KNOCKOUT + aftermath(bench, { ...nextEnemy, hp: enemyHp }, next);
    hp = Math.min(me.stats.hp, hp - residual(nextMe, nextState));
    enemyHp -= residual(nextEnemy, nextState);
    if (hp <= 0 || enemyHp <= 0) return value + (enemyHp <= 0 ? KNOCKOUT : 0) - (hp <= 0 ? KNOCKOUT : 0);
    value = lost(enemy.hp, enemyHp, enemy) - lost(me.hp, hp, me);
    const after = race({ ...nextMe, hp, ...(cure && { status: null }) }, { ...nextEnemy, hp: enemyHp }, next, { myIdle, enemyIdle: enemyIdle - (enemyIdle >= 1 && first ? 1 : 0) + (sleepLater ? 1.7 : 0) });
    return value + after;
  };

  return ids.map((id) => {
    const move = dex.moves.get(id);
    if (move.category === 'Status') return { id, value: statusValue(id, me, enemy, context, exchange) };
    if (['fakeout', 'firstimpression'].includes(id) && context.acted) return { id, value: -2 };
    const damage = Math.min(enemy.hp, estimate(id, me, enemy, state));
    const accuracy = accuracyOf(move, me, enemy, state) * (['suckerpunch', 'upperhand', 'focuspunch'].includes(id) ? 0.6 : 1) * (['futuresight', 'lastresort', 'belch'].includes(id) ? 0.2 : 1);
    const first = goesFirst(move, me, state) ? true : move.priority < 0 ? false : undefined;
    const after = move.self?.boosts ? withBoosts(me, move.self.boosts) : move.secondary?.chance === 100 && move.secondary.self?.boosts ? withBoosts(me, move.secondary.self.boosts) : me;
    let target = move.secondary?.chance === 100 && move.secondary.boosts ? withBoosts(enemy, move.secondary.boosts) : enemy;
    const inflicted = move.secondary?.status;
    const chance = (move.secondary?.chance ?? 0) / 100;
    if (inflicted && chance === 1 && canStatus(inflicted, enemy, me, state, move)) target = { ...enemy, status: inflicted };
    if (id === 'saltcure') target = withEffect(enemy, 'saltcure');
    // HP the move gives or takes back, once it has been used.
    let heal = 0;
    if (move.drain) heal = (damage * move.drain[0]) / move.drain[1] / me.stats.hp;
    if (move.recoil && !['rockhead', 'magicguard'].includes(me.ability)) heal = -(damage * move.recoil[0]) / move.recoil[1] / me.stats.hp;
    if (move.selfdestruct) heal = -1;
    if (move.mindBlownRecoil && me.ability !== 'magicguard') heal = -0.5;
    const waits = move.flags.recharge ? 1 : move.flags.charge && tempo(move, me, state) < 1 ? 1 : 0;
    const dealt = waits && move.flags.charge ? 0 : damage;
    // A Choice item allows nothing else from here on.
    const next = CHOICE_ITEMS.has(me.item) ? { ...after, moves: [id] } : after;
    let hitValue = exchange(next, target, { dealt, first, heal, myIdle: move.flags.recharge ? 1 : 0, enemyIdle: id === 'fakeout' ? 1 : 0 });
    if (move.selfSwitch && bench.length && damage < enemy.hp) hitValue = Math.max(hitValue, hitValue * 0.5 + 0.1 + 0.5 * aftermath(bench, { ...enemy, hp: enemy.hp - damage }, context));
    if (inflicted && chance < 1 && !enemy.status) hitValue += chance * 0.25;
    if (move.secondary?.volatileStatus === 'flinch' && speedOf(me, state) > speedOf(enemy, state)) hitValue += chance * 0.3;
    if (damage === 0) hitValue -= 0.1;
    const missValue = accuracy < 1 ? exchange(me, enemy) : 0;
    return { id, value: accuracy * hitValue + (1 - accuracy) * missValue };
  }).sort((a, b) => b.value - a.value);
}

/** What the rest of the team could still do about an enemy, at half weight. */
function aftermath(bench, enemy, context) {
  if (!bench.length) return -0.5;
  return 0.5 * Math.max(...bench.map((entry) => race(entry.known, enemy, { ...context, state: fieldWith(context.state, entry.known.ability) })));
}

/** HP lost to hazards on the way in. */
function hazardDamage(pokemon, state) {
  if (pokemon.ability === 'magicguard') return 0;
  let share = 0;
  for (const { id, layers } of state.player.conditions) {
    if (id === 'stealthrock') share += typeMultiplier('Rock', pokemon.types.map(title)) / 8;
    if (id === 'spikes' && isGrounded(pokemon, state)) share += [0, 1 / 8, 1 / 6, 1 / 4][layers ?? 1];
  }
  return share * pokemon.stats.hp;
}

/** The value of sending `next` in while the enemy attacks whoever was there. */
function switchValue(next, me, enemy, context) {
  const state = fieldWith(context.state, next.ability);
  const inside = { ...context, state };
  let foeNow = enemy;
  if (next.ability === 'intimidate' && !['clearbody', 'whitesmoke', 'innerfocus', 'owntempo', 'oblivious', 'scrappy', 'guarddog'].includes(enemy.ability)) foeNow = withBoosts(enemy, { atk: -1 });
  // The enemy expects me, so its move is a guess between the best against each.
  const seen = enemy.moves.filter((id) => dex.moves.get(id).category !== 'Status');
  const aimed = seen.map((id) => ({ id, damage: estimate(id, enemy, me, context.state) })).sort((a, b) => b.damage - a.damage)[0];
  const worst = threats(foeNow, next, state).steady;
  const hit = aimed && aimed.damage > 0 ? 0.6 * estimate(aimed.id, foeNow, next, state) + 0.4 * worst : worst * 0.8;
  const hp = next.hp - hit - hazardDamage(next, state);
  if (hp <= 0) return -lost(next.hp, 0, next) - KNOCKOUT - SWITCH_COST;
  return race({ ...next, hp }, foeNow, inside) - lost(next.hp, hp, next) - SWITCH_COST;
}

// ---- Choosing ----

function chooseTeam(table, sideId, careless, random) {
  const { pokemon } = table.side(sideId);
  const indexes = pokemon.map((_, index) => index);
  const always = table.mustBring(sideId);
  if (careless) {
    const others = shuffle(indexes.filter((index) => !always.includes(index)), random).slice(0, PICK_SIZE - always.length);
    return `team ${shuffle([...always, ...others], random).map((index) => index + 1).join('')}`;
  }
  const { state } = table.logs[sideId];
  const enemies = state.opponent.team.map((entry) => foe({ ...entry, boosts: {}, effects: [], moves: [] }));
  const values = pokemon.map((entry) => {
    const me = own(entry, null, true);
    return enemies.map((enemy) => race(me, enemy, { state: fieldWith(state, me.ability) }));
  });
  const average = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
  // A good three has an answer to everything, holds one Mega Stone, and is strong overall.
  let best = null;
  for (const a of indexes) for (const b of indexes) for (const c of indexes) {
    if (!(a < b && b < c)) continue;
    const trio = [a, b, c];
    if (!always.every((index) => trio.includes(index))) continue;
    const covered = average(enemies.map((_, enemy) => Math.max(...trio.map((index) => values[index][enemy]))));
    const megas = trio.filter((index) => data.items[pokemon[index].item]?.mega).length;
    const score = covered + average(trio.map((index) => average(values[index]))) + (megas === 1 ? 0.15 : megas > 1 ? -0.1 : 0) + random() * 0.15;
    if (!best || score > best.score) best = { trio, score };
  }
  const order = best.trio.sort((a, b) => average(values[b]) - average(values[a]) + (random() - 0.5) * 0.2);
  return `team ${order.map((index) => index + 1).join('')}`;
}

// How much better a turn has to look for a Pokémon to Terastallize: it can be done once, so the last one standing waits for nothing.
const TERA_WORTH = [0.02, 0.1, 0.18];
// Their form after it is much stronger, which the estimate doesn't see.
const GROWS_WITH_TERA = /^(terapagos|ogerpon)/;

/** The same Pokémon after it has Terastallized. */
const terastallized = (pokemon, tera) => ({ ...pokemon, tera, baseTypes: pokemon.types, types: tera === 'stellar' ? pokemon.types : [tera] });

function choose(table, difficulty, random = Math.random, sideId = 'p2') {
  const request = table.request(sideId);
  const careless = random() < CARELESS_RATES[difficulty];
  if (request.teamPreview) return chooseTeam(table, sideId, careless, random);

  const side = table.side(sideId);
  const { state } = table.logs[sideId];
  const reviving = request.side.pokemon.some((pokemon) => pokemon.reviving);
  const [current] = side.active;
  const megaAvailable = !state.player.megaUsed;
  const bench = side.pokemon.map((pokemon, index) => ({ pokemon, slot: index + 1 }))
    .filter(({ pokemon }) => (reviving ? pokemon.fainted : !pokemon.fainted && pokemon !== current))
    .map((entry) => ({ ...entry, known: own({ ...entry.pokemon, boosts: {}, species: entry.pokemon.species, battle: table.battle }, null, megaAvailable) }));
  const shown = state.opponent.team[state.opponent.active];
  const enemy = shown && !shown.fainted ? foe(shown) : null;

  if (request.forceSwitch) {
    if (careless || reviving || !enemy) return `switch ${pick(bench, random).slot}`;
    const worth = ({ known }) => race({ ...known, hp: Math.max(1, known.hp - hazardDamage(known, state)) }, enemy, { state: fieldWith(state, known.ability) });
    return `switch ${bench.map((entry) => ({ slot: entry.slot, value: worth(entry) })).sort((a, b) => b.value - a.value)[0].slot}`;
  }

  const [active] = request.active;
  const usable = active.moves.filter((move) => !move.disabled);
  // Mega Evolution costs nothing, so even the easy CPU uses it sooner or later.
  const mega = active.canMegaEvo && (!careless || random() < 0.5) ? ' mega' : '';
  // Recharging and Struggle aren't choices.
  if (usable.length === 1 && !data.moves[usable[0].id]) return `move ${usable[0].id}`;
  const tera = active.canTerastallize?.toLowerCase();
  const me = own(current, state.player.team[state.player.active], Boolean(active.canMegaEvo));
  // Even who picks at random doesn't go on with what was just seen to do nothing.
  const guarded = Boolean(enemy) && ONLY_WEAKNESSES.has(enemy.ability);
  const works = guarded ? usable.filter(({ id }) => !isBlocked(id, me, enemy, state)) : usable;
  // Nothing it has works, but someone behind it could do more.
  const hurts = (pokemon) => pokemon.moves.some((id) => estimate(id, pokemon, enemy, state) > 0);
  const relief = guarded && !active.trapped && !active.maybeTrapped && !hurts(me) ? bench.filter(({ known }) => hurts(known)) : [];
  if (careless && relief.length) return `switch ${pick(relief, random).slot}`;
  if (careless || !enemy || !usable.length) return `move ${pick(works.length ? works : usable.length ? usable : active.moves, random).id}${mega || (tera && random() < 0.25 ? ' terastallize' : '')}`;

  const context = { state: active.canMegaEvo ? fieldWith(state, me.ability) : state, acted: current.activeMoveActions > 0, guarded: Boolean(current.volatiles.stall), enemyMove: table.side(sideId).foe.active[0]?.lastMove?.id, ownMove: current.lastMove?.id };
  const ids = usable.map(({ id }) => id);
  let ranked = rankMoves(ids, me, enemy, context, bench);
  let change = mega;
  if (tera) {
    const after = rankMoves(ids, terastallized(me, tera), enemy, context, bench);
    const gain = after[0].value - ranked[0].value + (GROWS_WITH_TERA.test(me.species) ? 0.2 : 0);
    if (gain > TERA_WORTH[Math.min(bench.length, 2)]) {
      ranked = after;
      change = ' terastallize';
    }
  }
  // Between moves that are as good as each other, don't be predictable.
  const move = pick(ranked.filter(({ value }) => value > ranked[0].value - 0.04), random);
  if (bench.length && !active.trapped && !active.maybeTrapped) {
    const [best] = bench.map((entry) => ({ slot: entry.slot, value: switchValue(entry.known, me, enemy, { state }) + (relief.includes(entry) ? 0.6 : 0) })).sort((a, b) => b.value - a.value);
    // Coming in only to leave again gives the player free hits.
    if (best.value > move.value + (current.activeTurns <= 1 ? 0.3 : 0)) return `switch ${best.slot}`;
  }
  return `move ${move.id}${change}`;
}

module.exports = {
  DIFFICULTIES, DEFAULT_DIFFICULTY, isDifficulty, choose,
  // Shared with cpuDoubles.js.
  CARELESS_RATES, TYPICAL_MOVES, own, foe, fieldWith, accuracyOf, tempo, goesFirst, canStatus, hazardDamage, withBoosts, terastallized,
};
