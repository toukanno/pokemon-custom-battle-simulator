const { randomInt } = require('node:crypto');
const { Battle, extractChannelMessages } = require('@pkmn/sim');
const { RULES } = require('./dex');
const { DEFAULT_POOL, areKinds, isPool } = require('./catalog');
const { BattleLog } = require('./battleLog');
const { STYLES, DEFAULT_STYLE, isStyle, checkTeam, toSimulatorTeam, createRandomTeam } = require('./team');
const { describeSlots, writeChoice, plainChoices } = require('./doubles');
const { LIMITS, readTime, measure, readClock, describeClock, judgeClock } = require('./clock');
const { IMMUNE, ONLY_WEAKNESSES, typeOf, typeMultiplier, effectivenessOf, isBlocked } = require('./matchup');
const { damageHint } = require('./hint');
const { isOriginal } = require('./originals');
const { createMonsterTeam, hasMonsters } = require('./monsters');
const cpu = require('./cpu');
const cpuDoubles = require('./cpuDoubles');

/**
 * A match against the CPU, kept entirely in the token the client holds.
 *
 * The token stores the seed, both teams and every choice made so far, the
 * CPU's included. Each request replays them, so any API instance can carry on
 * a match, and repeating a request gives the same battle.
 */
const VERSION = 2;
const MAX_CHOICES = 1000;
const MAX_TOKEN_LENGTH = 96_000;

class MatchError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    Object.assign(this, { statusCode, details });
  }
}

function encode(match) {
  return Buffer.from(JSON.stringify(match)).toString('base64url');
}

function decode(token) {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  let match;
  try {
    match = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  const style = match?.style ?? DEFAULT_STYLE;
  if (!isStyle(style)) return null;
  // In a double battle there is a part for each place of the field.
  const isChoice = (choice) => typeof choice === 'string' && (style === 'doubles'
    ? /^team [1-6]{4}$/.test(choice) || (choice.split(', ').length === 2 && choice.split(', ').every((part) => /^(pass|move [a-z0-9]+( -?[12])?( mega| terastallize)?|switch [1-6])$/.test(part)))
    : /^(team [1-6]{3}|move [a-z0-9]+( mega| terastallize)?|switch [1-6])$/.test(choice));
  const isTurn = (turn) => turn && ['select', 'turn', 'switch'].includes(turn.phase) && Boolean(readTime(turn)) &&
    Array.isArray(turn.choices) && turn.choices.every((entry) => Array.isArray(entry) && ['p1', 'p2'].includes(entry[0]) && isChoice(entry[1]));
  const valid = match?.version === VERSION &&
    Array.isArray(match.seed) && match.seed.length === 4 && match.seed.every((part) => Number.isInteger(part) && part >= 0 && part < 65536) &&
    (match.pool === undefined || isPool(match.pool)) && (match.without === undefined || areKinds(match.without)) && cpu.isDifficulty(match.difficulty) && [undefined, true].includes(match.forfeited) &&
    (match.monsters === undefined || (match.monsters === true && match.pool === 'all')) &&
    Array.isArray(match.turns) && match.turns.every(isTurn) &&
    match.turns.reduce((sum, turn) => sum + turn.choices.length, 0) <= MAX_CHOICES;
  if (!valid) return null;
  const [player, opponent] = [match.player, match.opponent].map((team) => checkTeam(team, match.pool, style, match.without));
  if (player.errors || opponent.errors) return null;
  return { ...match, player: player.team, opponent: opponent.team };
}

/** The simulator's battle together with what each side can see of it. */
class Table {
  constructor(match) {
    this.match = match;
    this.style = match.style ?? DEFAULT_STYLE;
    const { places, picks } = STYLES[this.style];
    this.picks = picks;
    const { dex, formats } = RULES[match.pool ?? DEFAULT_POOL];
    const format = formats[this.style];
    this.battle = new Battle({
      formatid: format.id, format, seed: match.seed.join(','),
      p1: { name: 'player', team: toSimulatorTeam(match.player) },
      p2: { name: 'opponent', team: toSimulatorTeam(match.opponent) },
    }, dex);
    // The simulator gives a double knockout to whoever faints last. After Steel
    // Beam that is its user, who loses in the game.
    const { battle } = this;
    battle.checkWin = function checkWin(faintData) {
      const lost = faintData?.effect?.id === 'steelbeam' && faintData.source === faintData.target ? faintData.target.side : null;
      if (lost && this.sides.every((side) => !side.pokemonLeft)) return this.win(lost.foe);
      return Battle.prototype.checkWin.call(this, faintData);
    };
    this.logs = { p1: new BattleLog('p1', match.player, places, match.opponent), p2: new BattleLog('p2', match.opponent, places, match.player) };
    this.readPosition = 0;
    this.result = null;
    for (const turn of match.turns) {
      for (const [side, choice] of turn.choices) this.choose(side, choice);
      this.readLog();
    }
    this.readLog();
    this.result = match.forfeited ? { winner: 'opponent', reason: 'forfeit' } : judgeClock(readClock(match.turns));
  }

  choose(side, choice) {
    if (!this.battle.choose(side, choice)) throw new MatchError(400, '対戦の履歴が正しくありません。');
  }

  /** Hands each side the new lines of the log that it is allowed to read. */
  readLog() {
    const lines = this.battle.log.slice(this.readPosition).join('\n');
    this.readPosition = this.battle.log.length;
    const channels = extractChannelMessages(lines, [1, 2]);
    this.logs.p1.read(channels[1]);
    this.logs.p2.read(channels[2]);
  }

  side(sideId) {
    return this.battle[sideId];
  }

  request(sideId) {
    const { activeRequest } = this.side(sideId);
    if (this.battle.ended || !activeRequest || activeRequest.wait || this.side(sideId).isChoiceDone()) return null;
    return activeRequest;
  }

  /** Position in the simulator's current order of the Pokémon at a team index. */
  slotOf(sideId, index) {
    return this.side(sideId).pokemon.findIndex((pokemon) => pokemon.name === String(index)) + 1;
  }

  /** The Pokémon the CPU never leaves behind, by their place in its team. */
  mustBring(sideId) {
    return this.match.monsters && sideId === 'p2' ? this.match.opponent.flatMap(({ species }, index) => (isOriginal(species) ? [index] : [])) : [];
  }

  /** What the CPU wants to do now. */
  think(random) {
    return (this.style === 'doubles' ? cpuDoubles : cpu).choose(this, this.match.difficulty, random);
  }

  /**
   * Enters the CPU's choice and returns it. The simulator can turn one down for
   * a reason the CPU couldn't know, such as a move sealed by Imprison; it then
   * marks that in the request, and the CPU chooses again.
   */
  enterCpuChoice(choice, random) {
    for (let i = 0; i < 6; i += 1) {
      if (this.battle.choose('p2', choice)) return choice;
      choice = this.think(random);
    }
    throw new Error(`The CPU has no valid choice: ${choice}`);
  }

  /** Lets the CPU answer whatever it has been asked, until it's the player's turn. */
  playCpu(choices, random) {
    // Only so many answers can be needed in a turn; stop if something loops.
    for (let i = 0; i < 20 && this.request('p2'); i += 1) {
      const choice = this.enterCpuChoice(this.think(random), random);
      choices.push(['p2', choice]);
      this.readLog();
      if (this.request('p1')) return;
    }
  }
}

/** The player's own Pokémon, with the details only their owner knows. */
function describeOwnTeam(table, sideId = 'p1') {
  const { state } = table.logs[sideId];
  const { active } = table.side(sideId);
  return table.side(sideId).pokemon.map((pokemon) => {
    const index = Number(pokemon.name);
    // The log follows a disguised Pokémon under the name it poses as.
    const { boosts, effects } = state.player.team[state.player.actives[active.indexOf(pokemon)] ?? index] ?? state.player.team[index];
    return {
      ...state.player.team[index],
      index, boosts, effects,
      hp: pokemon.hp, maxHp: pokemon.maxhp, status: pokemon.fainted ? null : pokemon.status || null, fainted: pokemon.fainted,
      item: pokemon.item || null, ability: pokemon.ability,
      ...(table.match.pool === 'all' && { teraType: pokemon.teraType.toLowerCase() }),
      // A copied Pokémon's exact stats would give away its points and nature.
      stats: { ...(pokemon.transformed ? pokemon.baseStoredStats : pokemon.storedStats) },
      moves: pokemon.moveSlots.map((slot) => ({ id: slot.id, pp: slot.pp, maxPp: slot.maxpp })),
    };
  });
}

/** The matchup, with an ability or item of the opponent only once the player has seen it. */
function shownEffectiveness(moveId, own, opponent, state) {
  const effectiveness = effectivenessOf(moveId, own, opponent, state);
  return effectiveness && isBlocked(moveId, own, opponent, state) ? 0 : effectiveness;
}

/**
 * How each of the player's Pokémon does against each of the opponent's, from 2
 * (well) to -2 (badly). Only what the selection screen shows is used: the
 * player's own moves, and the species of the opponent's team.
 */
function describeMatchups(table, sideId) {
  const { state } = table.logs[sideId];
  const calm = { weather: null, fields: [] };
  return table.side(sideId).pokemon.map((pokemon) => {
    const me = { species: pokemon.species.id, ability: pokemon.ability, item: pokemon.item || null, types: pokemon.getTypes().map((type) => type.toLowerCase()) };
    return state.opponent.team.map((foe) => {
      const attack = Math.max(0, ...pokemon.moveSlots.map(({ id }) => effectivenessOf(id, me, { ...foe, ability: null, item: null }, calm) ?? 0));
      const threats = foe.types.map((type) => (IMMUNE[me.ability] === type ? 0 : typeMultiplier(type[0].toUpperCase() + type.slice(1), me.types.map((own) => own[0].toUpperCase() + own.slice(1)))));
      const threat = Math.max(0, ...threats.filter((value) => value > 1 || !ONLY_WEAKNESSES.has(me.ability)));
      const score = Math.log2(Math.max(attack, 0.25)) - Math.log2(Math.max(threat, 0.25));
      return Math.max(-2, Math.min(2, score));
    });
  });
}

/** What the player can do now. The client draws its buttons from this. */
function describeOptions(table, sideId = 'p1') {
  const request = table.request(sideId);
  if (!request || table.result) return null;
  if (request.teamPreview) return { type: 'select', count: table.picks, matchups: describeMatchups(table, sideId) };

  if (table.style === 'doubles') return { type: request.forceSwitch ? 'switch' : 'move', slots: describeSlots(table, sideId) };

  const side = table.side(sideId);
  const reviving = request.side.pokemon.some((pokemon) => pokemon.reviving);
  const bench = side.pokemon
    .filter((pokemon) => (reviving ? pokemon.fainted : !pokemon.fainted && pokemon !== side.active[0]))
    .map((pokemon) => Number(pokemon.name));
  if (request.forceSwitch) return { type: 'switch', reviving, switches: bench };

  const [active] = request.active;
  const { state } = table.logs[sideId];
  const opponent = state.opponent.team[state.opponent.active];
  const [pokemon] = side.active;
  const own = { species: pokemon.species.id, ability: pokemon.ability, item: pokemon.item || null, types: pokemon.getTypes().map((type) => type.toLowerCase()), tera: pokemon.terastallized?.toLowerCase(), effects: state.player.team[state.player.active]?.effects };
  return {
    type: 'move',
    canMega: Boolean(active.canMegaEvo),
    ...(active.canTerastallize && { canTera: active.canTerastallize.toLowerCase() }),
    trapped: Boolean(active.trapped),
    switches: active.trapped ? [] : bench,
    moves: active.moves.map((move) => ({
      id: move.id, pp: move.pp ?? null, maxPp: move.maxpp ?? null, disabled: Boolean(move.disabled),
      type: typeOf(move.id, own, state),
      effectiveness: opponent && !opponent.fainted ? shownEffectiveness(move.id, own, opponent, state) : null,
      damage: damageHint(move.id, pokemon, state.player.team[state.player.active], opponent, state),
    })),
  };
}

/** How the match ended, seen from one side: its own win is the player's. */
function describeResult(table, sideId = 'p1') {
  const { winner } = table.battle;
  const result = table.result ?? (table.battle.ended ? { winner: ['player', 'opponent'].includes(winner) ? winner : 'draw', reason: 'knockout' } : null);
  if (!result || sideId === 'p1') return result;
  return { ...result, winner: { player: 'opponent', opponent: 'player' }[result.winner] ?? result.winner };
}

function respond(match, table, events = [], sideId = 'p1') {
  const state = table.logs[sideId].snapshot();
  const indexes = table.side(sideId).active.map((pokemon) => (pokemon ? Number(pokemon.name) : null));
  const shown = state.player.actives.map((index) => state.player.team[index] ?? null);
  return {
    battleId: encode(match),
    revision: match.turns.length,
    difficulty: match.difficulty,
    pool: match.pool ?? DEFAULT_POOL,
    without: match.without ?? [],
    ...(match.monsters && { monsters: true }),
    style: table.style,
    view: {
      turn: state.turn,
      weather: state.weather,
      fields: state.fields,
      player: {
        ...state.player,
        active: indexes[0] ?? null,
        actives: state.player.actives.map((_, place) => indexes[place] ?? null),
        // What stands on the field, which is a disguise while Illusion lasts.
        ...(table.style === 'doubles' ? { shownActives: shown } : { shown: shown[0] }),
        team: describeOwnTeam(table, sideId),
      },
      opponent: state.opponent,
    },
    options: describeOptions(table, sideId),
    clock: describeClock(readClock(match.turns)),
    limits: LIMITS,
    result: describeResult(table, sideId),
    events,
  };
}

// The stronger the CPU, the closer its team is to what ranked matches look like.
const TEAM_LIKENESS = { easy: 0.3, normal: 1, hard: 1.5 };

/** The CPU's own team for a match, with two monsters in it if they are let loose. */
const createCpuTeam = (random, difficulty, pool, style, without, monsters) => (monsters ? createMonsterTeam(random, TEAM_LIKENESS[difficulty], style, without)
  : createRandomTeam(random, TEAM_LIKENESS[difficulty], pool, style, without));

/** Says why the monsters can't be let loose, if they can't. */
function checkMonsters(monsters, pool, without) {
  if (typeof monsters !== 'boolean') throw new MatchError(400, 'バケモノ解禁戦の選び方が正しくありません。');
  if (monsters && pool !== 'all') throw new MatchError(400, 'バケモノ解禁戦は「全ポケモン」でだけ遊べます。');
  if (monsters && !hasMonsters(without)) throw new MatchError(400, 'バケモノ解禁戦では、オリジナルを「なし」にできません。');
}

function startMatch({ team, opponentTeam, difficulty = cpu.DEFAULT_DIFFICULTY, pool = DEFAULT_POOL, style = DEFAULT_STYLE, without = [], monsters = false } = {}, random = Math.random, seed = Array.from({ length: 4 }, () => randomInt(65536))) {
  if (!isStyle(style)) throw new MatchError(400, '対戦の形式が正しくありません。');
  if (!isPool(pool)) throw new MatchError(400, '使えるポケモンの選び方が正しくありません。');
  if (!areKinds(without)) throw new MatchError(400, '使わないポケモンの分類が正しくありません。');
  if (!cpu.isDifficulty(difficulty)) throw new MatchError(400, '難易度が正しくありません。');
  checkMonsters(monsters, pool, without);
  const player = checkTeam(team, pool, style, without);
  if (player.errors) throw new MatchError(400, player.errors[0], player.errors);
  const opponent = opponentTeam === undefined ? { team: createCpuTeam(random, difficulty, pool, style, without, monsters) } : checkTeam(opponentTeam, pool, style, without);
  if (opponent.errors) throw new MatchError(400, opponent.errors[0], opponent.errors);

  const match = {
    version: VERSION, seed, difficulty,
    player: player.team, opponent: opponent.team, turns: [], ...(pool !== DEFAULT_POOL && { pool }), ...(style !== DEFAULT_STYLE && { style }), ...(without.length > 0 && { without }), ...(monsters && { monsters }),
  };
  return respond(match, new Table(match));
}

/** The simulator's wording for what the player asked to do. */
function toChoice(table, action, sideId = 'p1') {
  const options = describeOptions(table, sideId);
  if (options.type === 'select') {
    const order = Array.isArray(action.order) ? action.order : [];
    const size = table.match[sideId === 'p1' ? 'player' : 'opponent'].length;
    const valid = order.every((index) => Number.isInteger(index) && index >= 0 && index < size) && new Set(order).size === order.length;
    if (action.type !== 'select' || !valid || order.length !== table.picks) throw new MatchError(400, `${table.picks}匹選んでください。`);
    return `team ${order.map((index) => index + 1).join('')}`;
  }
  if (options.slots) {
    const { choice, error } = writeChoice(options.slots, options.type === 'switch', action.type === 'pair' ? action.actions : null, (index) => table.slotOf(sideId, index));
    if (error) throw new MatchError(400, error);
    return choice;
  }
  if (action.type === 'switch') {
    if (options.trapped) throw new MatchError(409, '今は交代できません。');
    if (!options.switches.includes(action.index)) throw new MatchError(400, 'そのポケモンには交代できません。');
    return `switch ${table.slotOf(sideId, action.index)}`;
  }
  if (action.type === 'move' && options.type === 'move') {
    const move = options.moves.find(({ id }) => id === action.move);
    if (!move || move.disabled) throw new MatchError(400, 'その技は使えません。');
    if (action.mega && !options.canMega) throw new MatchError(400, '今はメガシンカできません。');
    if (action.tera && !options.canTera) throw new MatchError(400, '今はテラスタルできません。');
    return `move ${move.id}${action.mega ? ' mega' : action.tera ? ' terastallize' : ''}`;
  }
  throw new MatchError(400, 'その行動はできません。');
}

/** What is done for a player who ran out of time. */
function defaultChoice(table, action) {
  const options = describeOptions(table);
  if (options.type === 'select') {
    const chosen = (Array.isArray(action.order) ? action.order : [])
      .filter((index, position, all) => Number.isInteger(index) && table.match.player[index] && all.indexOf(index) === position);
    const rest = table.match.player.map((_, index) => index).filter((index) => !chosen.includes(index));
    return `team ${[...chosen, ...rest].slice(0, table.picks).map((index) => index + 1).join('')}`;
  }
  if (options.slots) return plainChoices(options.slots, options.type === 'switch', (index) => table.slotOf('p1', index)).next().value;
  if (options.type === 'switch') return `switch ${table.slotOf('p1', options.switches[0])}`;
  const move = options.moves.find(({ disabled }) => !disabled) ?? options.moves[0];
  return `move ${move.id}`;
}

/**
 * Enters what the player chose. Some limits only come to light by trying: that
 * an ability keeps the Pokémon in, or that the opponent has sealed the move.
 * `details` lets the client close that way for the rest of the decision.
 */
function enterPlayerChoice(table, choice, action, sideId = 'p1') {
  if (table.battle.choose(sideId, choice)) return choice;
  if (action.type === 'pair') {
    // The simulator stops at the place it can't accept.
    const position = Math.min(1, table.side(sideId).choice.actions.length);
    const wrong = action.actions[position];
    if (wrong?.type === 'switch') throw new MatchError(409, '相手のポケモンの影響で、今は交代できません。', { position, trapped: true });
    throw new MatchError(409, 'その技は封じられていて使えません。', { position, disabled: wrong?.move });
  }
  if (action.type === 'switch') throw new MatchError(409, '相手のポケモンの影響で、今は交代できません。', { trapped: true });
  if (action.type === 'move') throw new MatchError(409, 'その技は封じられていて使えません。', { disabled: action.move });
  throw new MatchError(400, 'その行動はできません。');
}

/** The same for a player who ran out of time: tries the next move until one is accepted. */
function enterDefault(table, choice) {
  const options = describeOptions(table);
  const others = options.slots ? [...plainChoices(options.slots, options.type === 'switch', (index) => table.slotOf('p1', index))]
    : (options.moves ?? []).filter(({ disabled }) => !disabled).map(({ id }) => `move ${id}`);
  const entered = [choice, ...others].find((entry) => table.battle.choose('p1', entry));
  if (!entered) throw new MatchError(400, 'その行動はできません。');
  return entered;
}

function playTurn({ battleId, action } = {}, random = Math.random) {
  const match = decode(battleId);
  if (!match) throw new MatchError(400, '対戦データが正しくありません。');
  const time = readTime(action);
  if (!action || typeof action !== 'object' || !time) throw new MatchError(400, '行動が正しくありません。');

  const table = new Table(match);
  if (describeResult(table)) throw new MatchError(409, 'この対戦は終わっています。');
  if (match.turns.length >= MAX_CHOICES / 2) throw new MatchError(409, '対戦が長くなりすぎました。');
  const shown = table.logs.p1.events.length;

  if (action.type === 'forfeit') {
    const next = { ...match, forfeited: true };
    return respond(next, new Table(next));
  }

  const request = table.request('p1');
  if (!request) throw new MatchError(400, '対戦の履歴が正しくありません。');
  const phase = request.teamPreview ? 'select' : request.forceSwitch ? 'switch' : 'turn';
  const { ms, elapsed, late } = measure(time, phase, describeClock(readClock(match.turns)), action.type === 'timeout');
  const turn = { phase, ms, elapsed, ...(late && { idle: true }), choices: [] };
  const next = { ...match, turns: [...match.turns, turn] };

  // The clock is judged first: a player who is out of time doesn't get the turn.
  table.result = judgeClock(readClock(next.turns));
  if (table.result) return respond(next, table);

  const choice = late ? defaultChoice(table, action) : toChoice(table, action);
  // The CPU answers before the player's choice is entered, so it can't react to it.
  const answer = table.request('p2') ? table.think(random) : null;
  const entered = late ? enterDefault(table, choice) : enterPlayerChoice(table, choice, action);
  turn.choices.push(['p1', entered]);
  if (answer) turn.choices.push(['p2', table.enterCpuChoice(answer, random)]);
  table.readLog();
  table.playCpu(turn.choices, random);
  table.readLog();
  return respond(next, table, table.logs.p1.events.slice(shown));
}

/**
 * A match as it stood after its first `step` decisions, with what the last of
 * them led to. The token in the answer can be played on from there, also when
 * the player gave up at that point.
 */
function reviewMatch({ battleId, step } = {}) {
  const match = decode(battleId);
  if (!match) throw new MatchError(400, '対戦データが正しくありません。');
  const total = match.turns.length;
  if (!Number.isInteger(step) || step < 1 || step > total) throw new MatchError(400, '見返す場面が正しくありません。');
  const upTo = (count) => ({ version: match.version, seed: match.seed, difficulty: match.difficulty, player: match.player, opponent: match.opponent, turns: match.turns.slice(0, count),
    ...(match.pool && { pool: match.pool }), ...(match.style && { style: match.style }), ...(match.without && { without: match.without }), ...(match.monsters && { monsters: true }) });
  const before = new Table(upTo(step - 1)).logs.p1.events.length;
  const past = upTo(step);
  const table = new Table(past);
  return { ...respond(past, table, table.logs.p1.events.slice(before)), total };
}

module.exports = { checkMonsters, respond, toChoice, enterPlayerChoice, startMatch, playTurn, reviewMatch, MatchError, VERSION, Table, encode, decode };
