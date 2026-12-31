const { dex } = require('./dex');
const { all: data } = require('./catalog');
const { ONLY_WEAKNESSES, isBlocked } = require('./matchup');
const { estimate, speedOf, hasField, isGrounded } = require('./estimate');
const { CARELESS_RATES, TYPICAL_MOVES, own, foe, fieldWith, accuracyOf, tempo, goesFirst, canStatus, hazardDamage, withBoosts, terastallized } = require('./cpu');
const { describeSlots, writeMove, replacementsOf } = require('./doubles');
const { shuffle, STYLES } = require('./team');

/**
 * The CPU in a double battle. Like cpu.js it knows only its own team and what
 * the battle log has shown it.
 *
 * It tries every pair of actions on a sketch of the turn: who moves first, what
 * is hit, who faints. What the turn gains or costs in HP counts, and so does how
 * both sides stand afterwards. The player's side is expected to attack, at times
 * where it does most and at times all on one of the two.
 */

const KNOCKOUT = 0.35;
const OUTLOOK = 0.55; // how much the position after the turn counts
const SWITCH_COST = 0.18;
const SPREAD = 0.75; // what a move does to each when it hits several
// How the player might aim: where it does most, or everything on one place.
const PLANS = [{ focus: null, share: 0.5 }, { focus: 0, share: 0.25 }, { focus: 1, share: 0.25 }];

// These work only on the first turn, which is seen to elsewhere.
const ONCE = new Set(['fakeout', 'firstimpression']);
const REDIRECTS = new Set(['followme', 'ragepowder']);
const PIVOTS = new Set(['uturn', 'voltswitch', 'flipturn', 'partingshot']);
const KEEPS_ATTACK = new Set(['clearbody', 'whitesmoke', 'innerfocus', 'owntempo', 'oblivious', 'scrappy', 'guarddog', 'hypercutter']);
const STOPS_PRIORITY = new Set(['armortail', 'queenlymajesty', 'dazzling']);
const RECOVERS = new Set(['synthesis', 'moonlight', 'morningsun', 'shoreup']);
const TERA_WORTH = 0.25;

const pick = (list, random) => list[Math.floor(random() * list.length)];
const isUp = (unit) => Boolean(unit) && unit.hp > 0;
const shareOf = (damage, unit) => Math.max(0, Math.min(damage, unit.hp)) / unit.stats.hp;
const hasCondition = (side, id) => side.conditions.some((condition) => condition.id === id);

/** Everything about a turn that doesn't change while pairs are compared, with a memory for damage. */
class Outlook {
  constructor(state) {
    this.state = state;
    this.known = new Map();
  }

  /** Average damage to one target, misses included. */
  damage(id, user, target, state) {
    const key = `${id}|${user.key}|${target.key}|${state.key ?? ''}|${user.mark ?? ''}|${target.mark ?? ''}`;
    if (this.known.has(key)) return this.known.get(key);
    const move = dex.moves.get(id);
    const value = estimate(id, user, target, state) * accuracyOf(move, user, target, state) * (ONCE.has(id) ? 1 : tempo(move, user, state));
    this.known.set(key, value);
    return value;
  }

  /** The attacks to expect from one of the player's: those seen, and usual ones while some are unseen. */
  attacksOf(unit) {
    if (unit.attacks) return unit.attacks;
    const seen = unit.moves.filter((id) => dex.moves.get(id).category !== 'Status');
    const physical = unit.stats.atk > unit.stats.spa;
    const usual = unit.moves.length >= 4 ? [] : unit.types.map((type) => TYPICAL_MOVES[type][physical ? 0 : 1]);
    unit.attacks = [...new Set([...seen, ...usual])];
    return unit.attacks;
  }
}

const isSpread = (move) => move.target === 'allAdjacentFoes' || move.target === 'allAdjacent';

/** The same Pokémon after something about it has changed; the mark keeps its damage apart in the memory. */
const changed = (unit, change, mark) => ({ ...unit, ...change, mark: `${unit.mark ?? ''}${mark}` });
const boosted = (unit, boosts) => changed(withBoosts(unit, boosts), {}, `b${Object.entries(boosts).map(([stat, stages]) => stat + stages).join('')}`);

/** How much of the other side's HP a Pokémon could take each turn from here, at best. */
function reach(outlook, unit, moves, targets, state) {
  const there = targets.filter(isUp);
  let best = 0;
  for (const id of moves) {
    const move = dex.moves.get(id);
    if (move.category === 'Status' || ONCE.has(id)) continue;
    const shares = there.map((target) => shareOf(outlook.damage(id, unit, target, state) * (isSpread(move) && there.length > 1 ? SPREAD : 1), target));
    best = Math.max(best, isSpread(move) ? shares.reduce((sum, share) => sum + share, 0) : Math.max(0, ...shares));
  }
  return best * (unit.status === 'slp' ? 0.35 : unit.status === 'par' ? 0.875 : 1);
}

/** How the two sides stand against each other: what each can do, and who moves first. */
function standing(outlook, mine, foes, state) {
  const reversed = hasField(state, 'trickroom') ? -1 : 1;
  const mySpeed = (unit) => speedOf(unit, state, state.player.conditions) * reversed;
  const foeSpeed = (unit) => speedOf(unit, state, state.opponent.conditions) * reversed;
  const [us, them] = [mine.filter(isUp), foes.filter(isUp)];
  const early = (speed, others) => (others.length ? 1 + (0.3 * others.filter((entry) => speed > entry).length) / others.length : 1);
  const ours = us.map((unit) => reach(outlook, unit, unit.moves, them, state) * early(mySpeed(unit), them.map(foeSpeed)));
  const theirs = them.map((unit) => reach(outlook, unit, outlook.attacksOf(unit), us, state) * early(foeSpeed(unit), us.map(mySpeed)));
  const sum = (list) => list.reduce((total, value) => total + value, 0);
  return sum(ours) - sum(theirs);
}

const priorityOf = (move, unit, state) => (goesFirst(move, unit, state) && move.priority <= 0 ? 1 : move.priority) + (unit.ability === 'prankster' && move.category === 'Status' ? 1 : 0);

/** Plays one pair of actions against one plan of the player's, and says what came of it. */
function playOut(outlook, start, actions, plan) {
  const { bench } = start;
  let { state } = start;
  const mine = [...start.mine];
  const foes = [...start.foes];
  const guarded = [false, false];
  const lost = { mine: 0, foes: 0 };
  let bonus = 0;
  let redirect = null;
  let screened = 1;
  let wideGuard = false;
  const helped = [1, 1];
  const flinched = new Set();
  const acted = new Set();

  const hit = (list, side, place, damage) => {
    const unit = list[place];
    if (!isUp(unit) || damage <= 0) return;
    const survives = (unit.item === 'focussash' || unit.ability === 'sturdy') && unit.hp === unit.stats.hp && damage >= unit.hp;
    const taken = survives ? unit.hp - 1 : Math.min(damage, unit.hp);
    lost[side] += taken / unit.stats.hp;
    list[place] = { ...unit, hp: unit.hp - taken };
    if (list[place].hp <= 0) lost[side] += KNOCKOUT;
  };

  // Coming in happens before any move.
  actions.forEach((action, place) => {
    if (action?.type !== 'switch') return;
    const next = bench.find(({ slot }) => slot === action.slot).known;
    mine[place] = { ...next, hp: Math.max(1, next.hp - hazardDamage(next, state)) };
    lost.mine += (next.hp - mine[place].hp) / next.stats.hp;
    bonus -= SWITCH_COST;
    if (next.ability === 'intimidate') foes.forEach((unit, i) => { if (isUp(unit) && !KEEPS_ATTACK.has(unit.ability)) foes[i] = boosted(unit, { atk: -1 }); });
    const after = fieldWith(state, next.ability);
    if (after !== state) state = { ...after, key: `${state.key ?? ''}${next.ability}` };
  });

  const reversed = hasField(state, 'trickroom') ? -1 : 1;
  const turns = [];
  actions.forEach((action, place) => {
    if (action?.type !== 'move' || !isUp(mine[place])) return;
    const move = dex.moves.get(action.id);
    if (!move.exists) return; // has to rest
    turns.push({ side: 'mine', place, action, move, priority: priorityOf(move, mine[place], state), speed: speedOf(mine[place], state, state.player.conditions) * reversed });
  });
  // The player's aim is settled before anyone moves.
  foes.forEach((unit, place) => {
    if (!isUp(unit) || (unit.status === 'slp' && !unit.waking)) return;
    let best = null;
    const there = [0, 1].filter((target) => isUp(mine[target]));
    for (const id of outlook.attacksOf(unit)) {
      const move = dex.moves.get(id);
      if (ONCE.has(id) && unit.settled) continue;
      const wide = isSpread(move);
      const aims = wide ? [there] : there.filter((target) => plan.focus === null || plan.focus === target || there.length === 1).map((target) => [target]);
      for (const targets of aims) {
        const worth = targets.reduce((sum, target) => {
          const share = shareOf(outlook.damage(id, unit, mine[target], state) * (wide && targets.length > 1 ? SPREAD : 1), mine[target]);
          return sum + share + (share >= mine[target].hp / mine[target].stats.hp ? KNOCKOUT : 0);
        }, 0);
        if (!best || worth > best.worth) best = { id, move, targets, worth, wide };
      }
    }
    if (best) turns.push({ side: 'foes', place, ...best, priority: priorityOf(best.move, unit, state), speed: speedOf(unit, state, state.opponent.conditions) * reversed });
  });
  turns.sort((a, b) => b.priority - a.priority || b.speed - a.speed);

  for (const turn of turns) {
    const { place, move } = turn;
    if (turn.side === 'foes') {
      const unit = foes[place];
      if (!isUp(unit) || flinched.has(place) || unit.status === 'slp') continue;
      acted.add(place);
      let targets = turn.wide ? turn.targets : redirect !== null && isUp(mine[redirect]) ? [redirect] : turn.targets;
      if (!turn.wide && !isUp(mine[targets[0]])) targets = [1 - targets[0]];
      if (turn.wide && wideGuard) continue;
      for (const target of targets) {
        if (!isUp(mine[target]) || guarded[target]) continue;
        hit(mine, 'mine', target, outlook.damage(turn.move.id, unit, mine[target], state) * (turn.wide && targets.length > 1 ? SPREAD : 1) * screened * (unit.status === 'par' ? 0.875 : 1));
      }
      continue;
    }

    const user = mine[place];
    if (!isUp(user)) continue;
    const { action } = turn;
    const id = move.id;
    const ally = 1 - place;
    if (move.priority > 0 && move.category !== 'Status' && foes.some((unit) => isUp(unit) && STOPS_PRIORITY.has(unit.ability))) { bonus -= 0.1; continue; }

    if (move.category !== 'Status') {
      const wide = isSpread(move);
      let targets = wide ? [0, 1].filter((target) => isUp(foes[target])) : [action.target?.position ?? 0];
      // A target that is gone leaves the move to the one beside it.
      if (!wide && !isUp(foes[targets[0]])) targets = [1 - targets[0]];
      targets = targets.filter((target) => isUp(foes[target]));
      const nearAlly = move.target === 'allAdjacent' && isUp(mine[ally]) && !guarded[ally];
      const share = wide && targets.length + (nearAlly ? 1 : 0) > 1 ? SPREAD : 1;
      if (ONCE.has(id) && action.late) { bonus -= 1; continue; }
      if (id === 'suckerpunch' && targets.some((target) => acted.has(target))) { bonus -= 0.05; continue; }
      let dealt = 0;
      for (const target of targets) {
        const damage = outlook.damage(id, user, foes[target], state) * share * helped[place];
        dealt += Math.min(damage, foes[target].hp);
        hit(foes, 'foes', target, damage);
        if (!isUp(foes[target]) || damage <= 0) continue;
        const { secondary } = move;
        if (id === 'fakeout' && !acted.has(target) && foes[target].ability !== 'innerfocus') flinched.add(target);
        if (secondary?.chance === 100 && secondary.boosts) foes[target] = boosted(foes[target], secondary.boosts);
        if (secondary?.status && secondary.chance < 100 && !foes[target].status) bonus += (secondary.chance / 100) * 0.15;
      }
      if (nearAlly) hit(mine, 'mine', ally, outlook.damage(id, user, mine[ally], state) * share);
      if (dealt <= 0) bonus -= 0.1;
      let now = mine[place];
      const change = move.self?.boosts ?? (move.secondary?.chance === 100 ? move.secondary.self?.boosts : null);
      if (change) now = boosted(now, change);
      if (['choiceband', 'choicespecs', 'choicescarf'].includes(now.item)) now = { ...now, moves: [id] };
      mine[place] = now;
      const cost = move.recoil && !['rockhead', 'magicguard'].includes(now.ability) ? (dealt * move.recoil[0]) / move.recoil[1] : now.item === 'lifeorb' && dealt > 0 ? now.stats.hp / 10 : 0;
      if (cost) hit(mine, 'mine', place, cost);
      if (move.selfdestruct) hit(mine, 'mine', place, now.stats.hp);
      if (move.drain && dealt > 0) mine[place] = { ...now, hp: Math.min(now.stats.hp, now.hp + (dealt * move.drain[0]) / move.drain[1]) };
      if (PIVOTS.has(id) && bench.length) bonus += 0.05;
      continue;
    }

    // ---- Status moves ----
    const target = action.target?.side === 'opponent' ? action.target.position : isUp(foes[0]) ? 0 : 1;
    const aimedAt = move.target === 'allAdjacentFoes' ? [0, 1].filter((entry) => isUp(foes[entry])) : [target];
    const accuracy = move.accuracy === true ? 1 : move.accuracy / 100;
    const blocked = (unit) => !isUp(unit) || unit.ability === 'goodasgold' || (unit.ability === 'magicbounce' && move.flags.reflectable) ||
      (user.ability === 'prankster' && unit.types.includes('dark'));
    if (move.stallingMove && id !== 'endure') {
      if (action.tired) bonus -= 0.7;
      else guarded[place] = true;
      bonus -= 0.04;
    } else if (REDIRECTS.has(id)) {
      if (isUp(mine[ally])) redirect = place; else bonus -= 0.1;
    } else if (id === 'wideguard') {
      wideGuard = true;
      bonus -= 0.05;
    } else if (id === 'helpinghand') {
      if (isUp(mine[ally]) && actions[ally]?.type === 'move') helped[ally] = 1.5; else bonus -= 0.1;
    } else if (id === 'tailwind') {
      if (hasCondition(state.player, id)) bonus -= 0.2;
      else state = { ...state, key: `${state.key ?? ''}wind`, player: { ...state.player, conditions: [...state.player.conditions, { id }] } };
    } else if (id === 'trickroom') {
      const fields = hasField(state, id) ? state.fields.filter((field) => field.id !== id) : [...state.fields, { id }];
      state = { ...state, fields, key: `${state.key ?? ''}room` };
    } else if (move.weather) {
      const weather = move.weather.toLowerCase();
      if (state.weather?.id === weather) bonus -= 0.2; else state = { ...state, weather: { id: weather }, key: `${state.key ?? ''}${weather}` };
    } else if (move.terrain) {
      if (hasField(state, move.terrain)) bonus -= 0.2; else state = { ...state, fields: [...state.fields.filter((field) => !field.id.endsWith('terrain')), { id: move.terrain }], key: `${state.key ?? ''}${move.terrain}` };
    } else if (['reflect', 'lightscreen', 'auroraveil'].includes(id)) {
      if (hasCondition(state.player, id) || (id === 'auroraveil' && state.weather?.id !== 'snowscape')) bonus -= 0.2;
      else { screened *= id === 'auroraveil' ? 0.67 : 0.83; bonus += id === 'auroraveil' ? 0.35 : 0.18; }
    } else if (move.heal || RECOVERS.has(id) || id === 'strengthsap') {
      const receiver = move.target === 'normal' || move.target === 'any' ? ally : place;
      const unit = mine[receiver];
      if (isUp(unit)) {
        const gained = Math.min(unit.stats.hp / (id === 'lifedew' ? 4 : 2), unit.stats.hp - unit.hp);
        lost.mine -= (gained / unit.stats.hp) * 0.9;
        mine[receiver] = { ...unit, hp: unit.hp + gained };
      }
      bonus -= 0.05;
    } else if (move.status) {
      let worked = false;
      for (const entry of aimedAt) {
        const unit = foes[entry];
        if (blocked(unit) || !canStatus(move.status, unit, user, state, move)) continue;
        worked = true;
        if (accuracy < 0.7) { bonus += 0.1; continue; }
        foes[entry] = changed(unit, { status: move.status, waking: acted.has(entry) }, move.status);
        bonus -= (1 - accuracy) * 0.3;
      }
      if (!worked) bonus -= 0.3;
    } else if (move.boosts && ['self', 'adjacentAllyOrSelf', 'allies'].includes(move.target)) {
      mine[place] = boosted(user, move.boosts);
    } else if (move.boosts) {
      const open = aimedAt.filter((entry) => !blocked(foes[entry]) && !KEEPS_ATTACK.has(foes[entry].ability) && !['defiant', 'competitive', 'contrary', 'mirrorarmor'].includes(foes[entry].ability));
      open.forEach((entry) => { foes[entry] = boosted(foes[entry], move.boosts); });
      bonus += open.length === 0 ? -0.2 : PIVOTS.has(id) && bench.length ? 0.06 : 0;
    } else if (id === 'encore' || id === 'disable') {
      const unit = foes[target];
      const last = unit?.lastMove && dex.moves.get(unit.lastMove);
      if (!last || blocked(unit) || acted.has(target) || unit.effects.some((effect) => effect.id === id)) bonus -= 0.2;
      else if (last.category === 'Status') { flinched.add(target); bonus += 0.25; } else bonus += 0.05;
    } else if (id === 'taunt') {
      bonus += !blocked(foes[target]) && foes[target].moves.some((entry) => dex.moves.get(entry).category === 'Status') ? 0.15 : -0.2;
    } else if (id === 'haze') {
      bonus += foes.reduce((sum, unit) => sum + (isUp(unit) ? Object.values(unit.boosts).reduce((total, value) => total + Math.max(0, value), 0) : 0), 0) * 0.12 - 0.15;
    } else bonus -= 0.15;
  }

  return lost.foes - lost.mine + bonus + OUTLOOK * standing(outlook, mine, foes, state);
}

const valueOf = (outlook, start, actions) => PLANS.reduce((sum, plan) => sum + plan.share * playOut(outlook, start, actions, plan), 0);

/** What one place could do: each move at each target worth it, and each replacement. */
function optionsFor(slot, unit, bench, turn) {
  const moves = slot.moves.filter(({ disabled }) => !disabled).flatMap((move) => {
    const base = { type: 'move', id: move.id, move, late: turn.late, tired: turn.tired };
    const { category, heal } = dex.moves.get(move.id);
    if (!move.aimed) return [{ ...base, target: move.places[0] }];
    // An ally is only aimed at to help it.
    const helps = category === 'Status' && heal;
    return move.places.filter(({ side }) => (side === 'player') === Boolean(helps)).map((target) => ({ ...base, target }));
  });
  const switches = slot.trapped ? [] : bench.filter(({ index }) => slot.switches.includes(index)).map(({ slot: place }) => ({ type: 'switch', slot: place }));
  return [...moves, ...switches];
}

function chooseTeam(table, sideId, careless, random) {
  const { pokemon } = table.side(sideId);
  const { picks } = STYLES.doubles;
  const indexes = pokemon.map((_, index) => index);
  const write = (order) => `team ${order.map((index) => index + 1).join('')}`;
  const always = table.mustBring(sideId);
  if (careless) return write(shuffle([...always, ...shuffle(indexes.filter((index) => !always.includes(index)), random).slice(0, picks - always.length)], random));
  const { state } = table.logs[sideId];
  const enemies = state.opponent.team.map((entry, index) => ({ ...foe({ ...entry, boosts: {}, effects: [], moves: [] }), key: `f${index}` }));
  const units = pokemon.map((entry, index) => ({ ...own(entry, null, true), key: `m${index}` }));
  const outlook = new Outlook(state);
  const worth = units.map((unit) => {
    const field = fieldWith(state, unit.ability);
    const at = field === state ? state : { ...field, key: unit.ability };
    return enemies.map((enemy) => standing(outlook, [unit], [enemy], at));
  });
  const average = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
  const knows = (index, ...ids) => ids.some((id) => units[index].moves.includes(id));
  const opener = (index) => (knows(index, 'fakeout') ? 0.35 : 0) + (knows(index, 'tailwind', 'trickroom', 'auroraveil') ? 0.35 : 0) + (knows(index, 'followme', 'ragepowder') ? 0.2 : 0) +
    (['drought', 'drizzle', 'sandstream', 'snowwarning', 'psychicsurge', 'grassysurge', 'electricsurge', 'intimidate'].includes(units[index].ability) ? 0.15 : 0);
  let best = null;
  const visit = (group, from) => {
    if (group.length < picks) {
      for (let next = from; next < indexes.length; next += 1) visit([...group, next], next + 1);
      return;
    }
    if (!always.every((index) => group.includes(index))) return;
    const covered = average(enemies.map((_, enemy) => Math.max(...group.map((index) => worth[index][enemy]))));
    const megas = group.filter((index) => data.items[pokemon[index].item]?.mega).length;
    const support = Math.min(0.5, group.reduce((sum, index) => sum + opener(index), 0));
    const score = covered + average(group.map((index) => average(worth[index]))) + (megas === 1 ? 0.2 : megas > 1 ? -0.1 : 0) + support * 0.5 + random() * 0.15;
    if (!best || score > best.score) best = { group, score };
  };
  visit([], 0);
  // One that sets things up goes first, beside the best attacker of the others.
  const [first] = [...best.group].sort((a, b) => opener(b) - opener(a) + (random() - 0.5) * 0.2);
  const rest = best.group.filter((index) => index !== first).sort((a, b) => average(worth[b]) - average(worth[a]) + (random() - 0.5) * 0.2);
  return write([first, ...rest]);
}

/** Who comes in for those that fainted, or left with a move. */
function chooseReplacements(outlook, slots, bench, mine, foes, careless, random) {
  const waiting = slots.flatMap((slot, place) => (slot ? [place] : []));
  const needed = replacementsOf(slots);
  let best = null;
  const visit = (place, chosen) => {
    if (place === slots.length) {
      const entries = chosen.filter(Boolean);
      if (entries.length !== needed) return;
      const side = mine.map((unit, i) => (chosen[i] ? chosen[i].known ?? unit : unit));
      const value = careless ? random() : standing(outlook, side, foes, outlook.state) + random() * 0.05;
      if (!best || value > best.value) best = { chosen, value };
      return;
    }
    visit(place + 1, [...chosen, null]);
    if (!waiting.includes(place)) return;
    for (const entry of bench(slots[place])) if (!chosen.some((other) => other?.slot === entry.slot)) visit(place + 1, [...chosen, entry]);
  };
  visit(0, []);
  return best.chosen.map((entry) => (entry ? `switch ${entry.slot}` : 'pass')).join(', ');
}

function choose(table, difficulty, random = Math.random, sideId = 'p2') {
  const request = table.request(sideId);
  const careless = random() < CARELESS_RATES[difficulty];
  if (request.teamPreview) return chooseTeam(table, sideId, careless, random);

  const side = table.side(sideId);
  const { state } = table.logs[sideId];
  const slots = describeSlots(table, sideId);
  const outlook = new Outlook(state);
  // Only one can Mega Evolve; the others are judged as they are.
  const megaPlace = request.active?.findIndex((active, place) => slots[place] && active.canMegaEvo) ?? -1;
  const theirs = table.side(sideId).foe.active;
  const mine = side.active.map((pokemon, place) => (pokemon && !pokemon.fainted
    ? { ...own(pokemon, state.player.team[state.player.actives[place]], place === megaPlace), key: `m${pokemon.name}` } : null));
  const foes = state.opponent.actives.map((index, place) => {
    const shown = state.opponent.team[index];
    return shown && !shown.fainted ? { ...foe(shown), key: `f${index}`, lastMove: theirs[place]?.lastMove?.id, settled: theirs[place]?.activeMoveActions > 0 } : null;
  });
  const known = side.pokemon.map((pokemon, index) => ({
    slot: index + 1, index: Number(pokemon.name),
    known: { ...own({ ...pokemon, boosts: {}, species: pokemon.species, battle: table.battle }, null, !state.player.megaUsed && megaPlace < 0), key: `m${pokemon.name}` },
  }));
  const allowed = (slot) => known.filter(({ index }) => slot.switches.includes(index));

  if (request.forceSwitch) return chooseReplacements(outlook, slots, allowed, mine, foes, careless, random);

  const bench = known.filter(({ index }) => slots.some((slot) => slot?.switches.includes(index)));
  const options = slots.map((slot, place) => {
    if (!slot) return [null];
    const pokemon = side.active[place];
    const list = optionsFor(slot, mine[place], bench, { late: pokemon.activeMoveActions > 0, tired: Boolean(pokemon.volatiles.stall) });
    return list.length ? list : [{ type: 'move', id: slot.moves[0].id, move: slot.moves[0], target: slot.moves[0].places[0] }];
  });
  const write = (actions, change = {}) => actions.map((action, place) => {
    if (!action) return 'pass';
    if (action.type === 'switch') return `switch ${action.slot}`;
    return `${writeMove(action.move, place, action.target)}${change.place === place ? change.words : ''}`;
  }).join(', ');
  const mega = { place: megaPlace, words: ' mega' };
  const pairs = options[0].flatMap((first) => options[1].filter((second) => !(first?.type === 'switch' && second?.type === 'switch' && first.slot === second.slot)).map((second) => [first, second]));

  /** A move aimed at someone it was just seen to do nothing to. Not even who picks at random goes on with those. */
  const wasted = (action, place) => {
    const target = action?.target?.side === 'opponent' && foes[action.target.position];
    return Boolean(target) && ONLY_WEAKNESSES.has(target.ability) && isBlocked(action.id, mine[place], target, state);
  };
  if (careless || !foes.some(isUp)) {
    const moves = pairs.filter((pair) => pair.every((action) => action?.type !== 'switch'));
    const works = moves.filter((pair) => !pair.some(wasted));
    const attacks = works.length ? works : moves;
    return write(pick(attacks.length ? attacks : pairs, random), megaPlace >= 0 && (!careless || random() < 0.5) ? mega : {});
  }

  const megaUnit = mine[megaPlace];
  const field = megaUnit ? fieldWith(state, megaUnit.ability) : state;
  const start = { state: field === state ? state : { ...field, key: 'mega' }, mine, foes, bench };
  // Who can't hurt anyone that is left makes room for someone who can.
  const hurts = (unit) => foes.some((target) => isUp(target) && unit.moves.some((id) => estimate(id, unit, target, state) > 0));
  const relief = (pair) => {
    if (!foes.some((target) => isUp(target) && ONLY_WEAKNESSES.has(target.ability))) return 0;
    return pair.filter((action, place) => action?.type === 'switch' && !hurts(mine[place]) && hurts(bench.find(({ slot }) => slot === action.slot).known)).length * 0.6;
  };
  const ranked = pairs.map((pair) => ({ pair, value: valueOf(outlook, start, pair) + relief(pair) - pair.filter(wasted).length * 0.3 })).sort((a, b) => b.value - a.value);
  // Between pairs that are as good as each other, don't be predictable.
  const chosen = pick(ranked.filter(({ value }) => value > ranked[0].value - 0.04), random);

  let change = mega;
  slots.forEach((slot, place) => {
    if (!slot?.canTera || (change !== mega && change.gain)) return;
    const tera = slot.canTera;
    const after = { ...start, mine: mine.map((unit, i) => (i === place ? changed(terastallized(unit, tera), {}, 'tera') : unit)) };
    if (chosen.pair[place]?.type !== 'move') return;
    const gain = valueOf(outlook, after, chosen.pair) - chosen.value;
    if (gain > TERA_WORTH && chosen.pair[megaPlace]?.type !== 'move') change = { place, words: ' terastallize', gain };
  });
  return write(chosen.pair, change);
}

module.exports = { choose };
