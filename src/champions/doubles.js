const { damageHint } = require('./hint');
const { typeOf, effectivenessOf, isBlocked } = require('./matchup');

/**
 * What a player can do in a double battle, and how it is written down for the
 * simulator. A decision has one entry for each place of the field, joined by a
 * comma; a place with nothing to decide passes.
 *
 * Targets are places: { side: 'opponent', position: 0 } is the opponent's first.
 */

// Moves of these kinds are aimed by hand. All the others know where they go.
const AIMED = new Set(['normal', 'any', 'adjacentFoe', 'adjacentAlly', 'adjacentAllyOrSelf']);
const SPREAD = new Set(['allAdjacent', 'allAdjacentFoes']); // these hit everyone, each for less
const PLACES = [0, 1];
const other = (position) => 1 - position;

const isStanding = (pokemon) => Boolean(pokemon) && !pokemon.fainted;
/** An inactive one has nothing to choose: it fainted, or waits in Dondozo's mouth. */
const canAct = (pokemon) => isStanding(pokemon) && !pokemon.volatiles.commanding;

/** Every place a move can reach or be aimed at from here, as long as someone stands there. */
function placesFor(target, position, isThere) {
  const foes = PLACES.map((place) => ({ side: 'opponent', position: place }));
  const ally = { side: 'player', position: other(position) };
  const self = { side: 'player', position };
  const places = {
    normal: [...foes, ally], any: [...foes, ally], adjacentFoe: foes, allAdjacentFoes: foes, randomNormal: foes, foeSide: [],
    adjacentAlly: [ally], adjacentAllyOrSelf: [self, ally], allAdjacent: [...foes, ally],
  }[target] ?? [];
  return places.filter(isThere);
}

/** The simulator counts the opponent's places from 1, and one's own from -1. */
const locationOf = ({ side, position }) => (side === 'opponent' ? position + 1 : -position - 1);

/** How a move is written down. One that has to go on, such as Outrage, comes without a kind but still wants a place. */
function writeMove(move, position, place) {
  if (!AIMED.has(move.target ?? 'normal')) return `move ${move.id}`;
  const fallback = move.target === 'adjacentAlly' ? { side: 'player', position: other(position) } : { side: 'opponent', position: 0 };
  return `move ${move.id} ${locationOf(place ?? move.places[0] ?? fallback)}`;
}

/**
 * What each place of a side can do, seen from that side, or null where there's
 * nothing to choose. `state` is what its own log shows.
 */
function describeSlots(table, sideId) {
  const request = table.request(sideId);
  const side = table.side(sideId);
  const { state } = table.logs[sideId];
  const bench = side.pokemon.filter((pokemon) => !pokemon.fainted && !side.active.includes(pokemon)).map((pokemon) => Number(pokemon.name));

  if (request.forceSwitch) {
    return side.active.map((pokemon, position) => {
      if (!request.forceSwitch[position]) return null;
      const reviving = Boolean(side.slotConditions[position].revivalblessing);
      const switches = reviving ? side.pokemon.filter(({ fainted }) => fainted).map(({ name }) => Number(name)) : bench;
      return { index: Number(pokemon.name), reviving, switches };
    });
  }

  const shown = { player: side.active.map((_, i) => state.player.team[state.player.actives[i]]), opponent: PLACES.map((i) => state.opponent.team[state.opponent.actives[i]]) };
  const isThere = ({ side: key, position }) => isStanding(shown[key][position]);
  return side.active.map((pokemon, position) => {
    if (!canAct(pokemon)) return null;
    const active = request.active[position];
    const types = pokemon.getTypes().map((type) => type.toLowerCase());
    const user = { species: pokemon.species.id, ability: pokemon.ability, item: pokemon.item || null, types, tera: pokemon.terastallized?.toLowerCase(), effects: shown.player[position]?.effects };
    const moves = active.moves.map((move) => {
      const reach = placesFor(move.target, position, isThere);
      const places = reach.map((place) => {
        const target = shown[place.side][place.position];
        const effectiveness = effectivenessOf(move.id, user, target, state);
        // Telepathy and the like keep an ally's attack away. The own side is known.
        const safe = place.side === 'player' && effectiveness && target.ability === 'telepathy';
        const hint = place.side === 'opponent' && damageHint(move.id, pokemon, shown.player[position], target, state, { doubles: true, shared: SPREAD.has(move.target) && reach.length > 1 });
        return { ...place, ...(hint && { damage: hint }), effectiveness: effectiveness && (safe || isBlocked(move.id, user, target, state)) ? 0 : effectiveness };
      });
      return {
        id: move.id, pp: move.pp ?? null, maxPp: move.maxpp ?? null, disabled: Boolean(move.disabled),
        type: typeOf(move.id, user, state), target: move.target ?? null, aimed: AIMED.has(move.target) && places.length > 1, places,
      };
    });
    return {
      index: Number(pokemon.name), canMega: Boolean(active.canMegaEvo), ...(active.canTerastallize && { canTera: active.canTerastallize.toLowerCase() }),
      trapped: Boolean(active.trapped), switches: active.trapped ? [] : bench, moves,
    };
  });
}

/** How many of the places that need a replacement can get one. */
const replacementsOf = (slots) => {
  const waiting = slots.filter(Boolean);
  const reviving = waiting.filter(({ reviving: revives }) => revives).length;
  return reviving + Math.min(waiting.length - reviving, waiting.find(({ reviving: revives }) => !revives)?.switches.length ?? 0);
};

/** One place's part of a decision, or an error to show. `slotOf` gives the simulator's place in the team. */
function writePart(action, slot, position, forced, slotOf) {
  if (!slot) return { part: 'pass' };
  if (forced && !action) return { part: 'pass' };
  if (action?.type === 'switch') {
    if (slot.trapped) return { error: '今は交代できません。', trapped: true };
    if (!slot.switches.includes(action.index)) return { error: 'そのポケモンには交代できません。' };
    return { part: `switch ${slotOf(action.index)}` };
  }
  if (action?.type !== 'move' || forced) return { error: '2匹分の行動を選んでください。' };
  const move = slot.moves.find(({ id }) => id === action.move);
  if (!move || move.disabled) return { error: 'その技は使えません。' };
  if (action.mega && !slot.canMega) return { error: '今はメガシンカできません。' };
  if (action.tera && !slot.canTera) return { error: '今はテラスタルできません。' };
  const place = move.places.find((entry) => entry.side === action.target?.side && entry.position === action.target?.position);
  if (move.aimed && !place) return { error: '技の対象を選んでください。' };
  return { part: `${writeMove(move, position, place)}${action.mega ? ' mega' : action.tera ? ' terastallize' : ''}` };
}

/** Writes the actions of both places down, or says why they can't be done. */
function writeChoice(slots, forced, actions, slotOf) {
  const list = Array.isArray(actions) ? actions : [];
  const parts = slots.map((slot, position) => writePart(list[position], slot, position, forced, slotOf));
  const wrong = parts.findIndex(({ error }) => error);
  if (wrong >= 0) return { error: parts[wrong].error, position: wrong };
  const chosen = slots.map((slot, position) => (slot ? list[position] : null));
  const incoming = chosen.filter((action) => action?.type === 'switch').map(({ index }) => index);
  if (new Set(incoming).size !== incoming.length) return { error: '同じポケモンを2か所には出せません。' };
  if (forced && incoming.length !== replacementsOf(slots)) return { error: '次に出すポケモンを選んでください。' };
  if (chosen.filter((action) => action?.mega).length > 1) return { error: 'メガシンカできるのは1匹だけです。' };
  if (chosen.filter((action) => action?.tera).length > 1) return { error: 'テラスタルできるのは1匹だけです。' };
  return { choice: parts.map(({ part }) => part).join(', ') };
}

/** Decisions to fall back on when time is up, the plainest first; the simulator may turn some down. */
function* plainChoices(slots, forced, slotOf) {
  if (forced) {
    const free = new Set(slots.flatMap((slot) => slot?.switches ?? []));
    yield slots.map((slot) => {
      const next = slot?.switches.find((index) => free.has(index));
      if (next === undefined) return 'pass';
      free.delete(next);
      return `switch ${slotOf(next)}`;
    }).join(', ');
    return;
  }
  const options = slots.map((slot, position) => {
    if (!slot) return ['pass'];
    const usable = slot.moves.filter(({ disabled }) => !disabled);
    // At an opponent, or whoever it can reach.
    return (usable.length ? usable : slot.moves).map((move) => writeMove(move, position));
  });
  for (const first of options[0]) for (const second of options[1]) yield `${first}, ${second}`;
}

module.exports = { canAct, isStanding, describeSlots, writeMove, writeChoice, plainChoices, replacementsOf };
