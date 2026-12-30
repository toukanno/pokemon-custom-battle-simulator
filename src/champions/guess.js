const { Pokemon } = require('@pkmn/sim');
const { all: data } = require('./catalog');
const { dex } = require('./dex');
const { toSimulatorTeam, shuffle, PICK_SIZE, STATS } = require('./team');

/**
 * Replaces what a side can't know about the other with guesses, in a copy of
 * the battle. search.js runs this on every copy before it plays one out, so
 * the search works from the same knowledge as cpu.js: the six species shown
 * at team preview and whatever the battle log has revealed since.
 *
 * - A Pokémon that hasn't come out could be any of the unseen species.
 * - Moves that haven't been used are filled in from the species' usual set.
 * - An item or ability that hasn't shown itself is the usual one, and so are
 *   the nature and stat points. HP is the share of the bar that was shown.
 *
 * Each call rolls its own guesses, so many copies cover many possibilities.
 */

const other = (sideId) => (sideId === 'p1' ? 'p2' : 'p1');
const megaStoneOf = (speciesId) => Object.keys(data.items).find((id) => data.items[id].mega?.[speciesId]);

/** The usual set of a species as the simulator wants it, under the name of its place in the team. `own` is what can be seen of an original. */
function usualSet(speciesId, index, item, own) {
  const { items, ...set } = data.species[speciesId].set;
  const [entry] = toSimulatorTeam([{ species: speciesId, item, tera: data.tera[speciesId], ...structuredClone(set), ...own }]);
  return { ...entry, name: String(index) };
}

/** An item nobody on that side is known to hold. A Mega Stone is a coin toss while the side can still Mega Evolve. */
function guessItem(speciesId, taken, megaOpen, random) {
  const stone = megaStoneOf(speciesId);
  // One Mega Evolution a side: a stone already seen or guessed rules out another.
  const stoneFree = megaOpen && ![...taken].some((id) => data.items[id]?.mega);
  if (stone && stoneFree && random() < 0.5) return stone;
  return data.species[speciesId].set.items.find((id) => !taken.has(id)) ?? null;
}

function moveSlot(battle, id) {
  const move = battle.dex.moves.get(id);
  const pp = battle.calculatePP(move, move.noPPBoosts ? 0 : 3);
  return { move: move.name, id: move.id, pp, maxpp: pp, target: move.target, disabled: false, disabledSource: '', used: false };
}

/** Fills in the unknown parts of a Pokémon that has been on the field. */
function fillIn(pokemon, seen, taken, megaOpen, random) {
  const { battle } = pokemon;
  const speciesId = dex.species.get(pokemon.set.species).id;
  const usual = data.species[speciesId]?.set;
  if (!usual) return;

  const megaEvolved = pokemon.species.isMega;
  if (!seen?.item && !seen?.lostItem && !megaEvolved) {
    const item = guessItem(speciesId, taken, megaOpen, random) ?? '';
    if (item !== pokemon.item) {
      pokemon.item = item;
      pokemon.itemState = battle.initEffectState({ id: item, target: pokemon });
    }
    // The engine settles who can Mega Evolve when a battle starts, from the real item.
    pokemon.canMegaEvo = megaOpen ? battle.actions.canMegaEvo(pokemon) : false;
  }
  if (pokemon.item) taken.add(pokemon.item);
  // Its Tera type stays hidden until it is used.
  if (!pokemon.terastallized) {
    pokemon.teraType = dex.types.get(data.tera[speciesId]).name;
    if (pokemon.canTerastallize) pokemon.canTerastallize = pokemon.teraType;
  }
  // A transformed Pokémon shows the moves and stats it copied; leave those as they are.
  if (pokemon.transformed) return;

  const shown = new Set(seen?.moves ?? []);
  const known = pokemon.baseMoveSlots.filter((slot) => shown.has(slot.id));
  const guessed = usual.moves.filter((id) => !shown.has(id)).slice(0, 4 - known.length);
  pokemon.baseMoveSlots = [...known, ...guessed.map((id) => moveSlot(battle, id))];
  pokemon.moveSlots = pokemon.baseMoveSlots.slice();

  if (!seen?.ability && !megaEvolved && usual.ability !== pokemon.baseAbility && pokemon.ability === pokemon.baseAbility) {
    pokemon.baseAbility = usual.ability;
    pokemon.ability = usual.ability;
    pokemon.abilityState = battle.initEffectState({ id: usual.ability, target: pokemon });
  }

  const nature = dex.natures.get(usual.nature).name;
  const evs = Object.fromEntries(STATS.map((stat) => [stat, usual.points?.[stat] ?? 0]));
  if (pokemon.set.nature !== nature || STATS.some((stat) => (pokemon.set.evs[stat] ?? 0) !== evs[stat])) {
    pokemon.set = { ...pokemon.set, nature, evs };
    const { hp, ...stats } = battle.spreadModify(pokemon.species.baseStats, pokemon.set);
    const share = pokemon.hp / pokemon.maxhp;
    pokemon.baseMaxhp = hp;
    pokemon.maxhp = hp;
    pokemon.hp = pokemon.fainted ? 0 : Math.max(1, Math.round(share * hp));
    Object.assign(pokemon.storedStats, stats);
    pokemon.baseStoredStats = { hp, ...stats };
    pokemon.speed = pokemon.storedStats.spe;
  }
  // The other side's HP is only shown as a share of the bar.
  if (seen?.seen && seen.maxHp && !pokemon.fainted) pokemon.hp = Math.max(1, Math.min(pokemon.maxhp, Math.round((pokemon.maxhp * seen.hp) / seen.maxHp)));
}

/**
 * Works out again which moves can be used, as the engine does at the start of
 * a turn. Being locked in by a Choice item, or kept from status moves by an
 * Assault Vest, would otherwise give away an item that was never shown.
 */
function refreshDisabled(pokemon) {
  const { battle } = pokemon;
  for (const slot of pokemon.moveSlots) Object.assign(slot, { disabled: false, disabledSource: '' });
  battle.runEvent('DisableMove', pokemon);
  for (const slot of pokemon.moveSlots) {
    const move = battle.dex.getActiveMove(slot.id);
    battle.singleEvent('DisableMove', move, null, pokemon);
    if (move.flags.cantusetwice && pokemon.lastMove?.id === slot.id) pokemon.disableMove(slot.id);
  }
}

/**
 * Whether a copy would give away something that can't be replaced by a guess:
 * the other side's move for this turn, already entered when a Pokémon of mine
 * leaves halfway through it, who hides behind Illusion, or a binding
 * move whose unrevealed remaining duration is stored by the engine.
 */
function givesAway(table, sideId) {
  const theirs = other(sideId);
  const committed = table.battle.queue.list.some((action) => action.pokemon?.side.id === theirs);
  const [active] = table.side(theirs).active;
  // The activation is public, but the stored duration (and hidden source item)
  // is not. Both sides may be bound, so conservatively avoid look-ahead.
  const bound = ['p1', 'p2'].some((side) =>
    table.side(side).active.some((pokemon) => pokemon?.volatiles.partiallytrapped));
  return bound || committed || Boolean(active && Number(active.name) !== table.logs[sideId].state.opponent.active);
}

function imagine(table, sideId, random) {
  const { battle } = table;
  const side = table.side(other(sideId));
  const view = table.logs[sideId].state.opponent;
  // Before the three are chosen there is nothing to play out.
  if (!view.team.length || side.pokemon.length > PICK_SIZE) return;

  const taken = new Set(view.team.flatMap((entry) => [entry.item, entry.lostItem]).filter(Boolean));
  const megaOpen = !view.megaUsed;
  const isKnown = (pokemon) => view.team[Number(pokemon.name)]?.seen || pokemon.isActive || pokemon.fainted;
  const kept = new Set(side.pokemon.filter(isKnown).map((pokemon) => Number(pokemon.name)));
  const unseen = shuffle(view.team.map((_, index) => index).filter((index) => !view.team[index].seen && !kept.has(index) && data.species[view.team[index].species]), random);

  for (const [place, pokemon] of side.pokemon.entries()) {
    if (isKnown(pokemon)) {
      fillIn(pokemon, view.team[Number(pokemon.name)], taken, megaOpen, random);
      continue;
    }
    const index = unseen.pop();
    if (index === undefined) continue;
    const speciesId = view.team[index].species;
    const item = guessItem(speciesId, taken, megaOpen, random);
    if (item) taken.add(item);
    const guess = new Pokemon(usualSet(speciesId, index, item, view.team[index].own), side);
    guess.position = pokemon.position;
    side.pokemon[place] = guess;
  }

  const [active] = side.active;
  if (battle.requestState === 'move' && active && !active.fainted) refreshDisabled(active);
  // What each side is asked depends on the moves and Pokémon that were just changed.
  const requests = battle.getRequests(battle.requestState);
  for (const [index, each] of battle.sides.entries()) if (each.activeRequest) each.activeRequest = requests[index];
}

module.exports = { imagine, givesAway };
