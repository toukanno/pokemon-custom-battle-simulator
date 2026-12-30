const { dex } = require('./dex');
const { all: data } = require('./catalog');
const { isOriginal, isOwnAbility, ownOf } = require('./originals');
const { START, END, ACTIVATE, STANCE, FIELD_START, FIELD_END, fill } = require('./battleText');

/**
 * Turns the simulator's battle log into the state and messages one player may
 * see. It reads only the lines sent to that player, so an item, ability or move
 * the opponent hasn't shown cannot leak into the result.
 *
 * Pokémon are named by their index in the team ("p2a: 4"), see match.js.
 */

const STAT_NAMES = { atk: '攻撃', def: '防御', spa: '特攻', spd: '特防', spe: '素早さ', accuracy: '命中率', evasion: '回避率' };
const STATUS_NAMES = { brn: 'やけど', par: 'まひ', slp: 'ねむり', frz: 'こおり', psn: 'どく', tox: 'もうどく' };
const TYPE_NAMES = {
  normal: 'ノーマル', fire: 'ほのお', water: 'みず', electric: 'でんき', grass: 'くさ', ice: 'こおり',
  fighting: 'かくとう', poison: 'どく', ground: 'じめん', flying: 'ひこう', psychic: 'エスパー', bug: 'むし',
  rock: 'いわ', ghost: 'ゴースト', dragon: 'ドラゴン', dark: 'あく', steel: 'はがね', fairy: 'フェアリー', stellar: 'ステラ',
};
const WEATHER = {
  sunnyday: { ja: '晴れ', item: 'heatrock' }, raindance: { ja: '雨', item: 'damprock' },
  sandstorm: { ja: '砂嵐', item: 'smoothrock' }, snowscape: { ja: '雪', item: 'icyrock' }, hail: { ja: 'あられ', item: 'icyrock' },
  desolateland: { ja: '強い日差し' }, primordialsea: { ja: '強い雨' }, deltastream: { ja: '乱気流' }, snow: { ja: '雪', item: 'icyrock' },
};
const FIELDS = {
  electricterrain: 'エレキフィールド', grassyterrain: 'グラスフィールド', mistyterrain: 'ミストフィールド',
  psychicterrain: 'サイコフィールド', trickroom: 'トリックルーム', gravity: 'じゅうりょく',
  magicroom: 'マジックルーム', wonderroom: 'ワンダールーム', mudsport: 'どろあそび', watersport: 'みずあそび',
  fairylock: 'フェアリーロック',
};
const TERRAINS = new Set(['electricterrain', 'grassyterrain', 'mistyterrain', 'psychicterrain']);
const SIDE_CONDITIONS = {
  reflect: { ja: 'リフレクター', turns: 5, screen: true }, lightscreen: { ja: 'ひかりのかべ', turns: 5, screen: true },
  auroraveil: { ja: 'オーロラベール', turns: 5, screen: true }, tailwind: { ja: 'おいかぜ', turns: 4 },
  safeguard: { ja: 'しんぴのまもり', turns: 5 }, mist: { ja: 'しろいきり', turns: 5 },
  stealthrock: { ja: 'ステルスロック' }, spikes: { ja: 'まきびし', layers: 3 },
  toxicspikes: { ja: 'どくびし', layers: 2 }, stickyweb: { ja: 'ねばねばネット' }, luckychant: { ja: 'おまじない', turns: 5 },
  waterpledge: { ja: '虹', turns: 4 }, firepledge: { ja: '火の海', turns: 4 }, grasspledge: { ja: '湿原', turns: 4 },
};
// Effects on a single Pokémon that have no move, item or ability of the same name.
const EFFECTS = {
  confusion: '混乱', attract: 'メロメロ', substitute: 'みがわり', perish3: 'ほろびのうた（あと3）',
  perish2: 'ほろびのうた（あと2）', perish1: 'ほろびのうた（あと1）', perish0: 'ほろびのうた（あと0）',
  trapped: '逃げられない状態', healreplacement: '回復の願い', typechange: 'タイプ変化', typeadd: 'タイプ追加',
  struggle: 'わるあがき', recoil: '反動', healblock: '回復封じ', recharge: '反動', flinch: 'ひるみ', partiallytrapped: '拘束', stockpile: 'たくわえる', iondeluge: 'プラズマシャワー', dynamax: 'ダイマックス',
};
// Which stat こだいかっせい and クォークチャージ have raised is part of the effect's name.
const PARADOX = /^(protosynthesis|quarkdrive)(atk|def|spa|spd|spe)$/;
const toId = (text) => (text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const clone = (value) => (value === undefined ? value : structuredClone(value));

/** "item: Leftovers" -> { kind: 'item', id: 'leftovers' } */
function parseEffect(text = '') {
  const match = /^(item|ability|move|pokemon): (.+)$/.exec(text);
  return match ? { kind: match[1], id: toId(match[2]), name: match[2] } : { kind: null, id: toId(text), name: text };
}

function effectName(text) {
  const { kind, id } = parseEffect(text);
  if (kind === 'item') return data.items[id]?.ja ?? text;
  if (kind === 'ability') return data.abilities[id] ?? text;
  // Only Mimikyu's broken disguise is named by the Pokémon it turns into.
  if (kind === 'pokemon') return id.startsWith('mimikyu') ? data.abilities.disguise : speciesInfo(id).ja;
  if (/^fallen\d$/.test(id)) return `${data.abilities.supremeoverlord}（倒れた味方${id.at(-1)}）`;
  const [, paradox, stat] = PARADOX.exec(id) ?? [];
  if (paradox) return `${data.abilities[paradox]}（${STAT_NAMES[stat]}）`;
  if (/^stockpile\d$/.test(id)) return `たくわえる×${id.at(-1)}`;
  return EFFECTS[id] ?? STATUS_NAMES[id] ?? FIELDS[id] ?? SIDE_CONDITIONS[id]?.ja ?? WEATHER[id]?.ja ??
    data.moves[id]?.ja ?? data.items[id]?.ja ?? data.abilities[id] ?? text.replace(/^(item|ability|move): /, '');
}

// Moves can give an ability that no Pokémon of the regulation has by itself.
const GIVEN_ABILITIES = { simple: 'たんじゅん', insomnia: 'ふみん', mummy: 'ミイラ' };
const moveName = (name) => data.moves[toId(name)]?.ja ?? name ?? '技';
const abilityName = (name) => data.abilities[toId(name)] ?? GIVEN_ABILITIES[toId(name)] ?? name;

function speciesInfo(id) {
  if (data.species[id]) return data.species[id];
  if (data.megas[id]) return data.megas[id];
  if (data.forms[id]) return data.forms[id];
  // A form that only exists in battle, such as Aegislash's blade form.
  const species = dex.species.get(id);
  const base = data.species[dex.species.get(species.battleOnly && typeof species.battleOnly === 'string'
    ? species.battleOnly : species.baseSpecies).id];
  return { ja: base?.ja ?? species.name, sprite: base?.sprite ?? species.num, types: species.types.map((type) => type.toLowerCase()) };
}

// What an ability brings about is shown after the ability itself.
const ABILITY_FIRST = new Set(['-status', '-immune', '-start', '-fail']);
// These land on the opponent later; they are nothing the user is in.
const DELAYED_ATTACKS = new Set(['futuresight', 'doomdesire']);
const STEALS = new Set(['magician', 'pickpocket', 'thief', 'covet']);

const PARTS_OF_AS_ONE = new Set(['unnerve', 'chillingneigh', 'grimneigh']);

/** Notes what a Pokémon goes back to when it leaves the field. */
function rememberHome(pokemon) {
  const { species, ja, sprite, types, ability } = pokemon;
  pokemon.home ??= { species, ja, sprite, types: [...types], ability };
  return pokemon.home;
}

function changeAbility(pokemon, name, before) {
  const home = rememberHome(pokemon);
  if (!pokemon.abilityChanged && data.abilities[toId(before)]) home.ability = toId(before);
  pokemon.abilityChanged = true;
  pokemon.ability = data.abilities[toId(name)] ? toId(name) : null;
}

/** The Tera type takes the place of a Pokémon's own, which still make its moves stronger. ステラ changes none. */
function terastallize(pokemon, tera) {
  const own = pokemon.baseTypes && pokemon.tera ? pokemon.baseTypes : pokemon.types;
  Object.assign(pokemon, { tera, baseTypes: [...own], types: tera === 'stellar' ? [...own] : [tera] });
  if (pokemon.home) pokemon.home.types = [...pokemon.types];
}

class BattleLog {
  /**
   * @param {'p1'|'p2'} viewer the side whose point of view this is
   * @param {{item, ability}[]} team that side's own Pokémon, whose items and abilities it knows
   * @param {number} places how many Pokémon each side has on the field
   * @param {object[]} foes the other side's team, of which only the chosen name, types and base stats of originals are used
   */
  constructor(viewer, team = [], places = 1, foes = []) {
    this.viewer = viewer;
    this.places = places;
    this.ownTeam = team;
    // Everyone can see these from the start, like a species.
    this.originals = { player: team, opponent: foes };
    this.events = [];
    this.lastUser = null;
    this.changedFrom = null; // the name before the last change of form
    this.state = {
      turn: 0, weather: null, fields: [],
      // `active` is the first of `actives`: the team index in each place of the field.
      player: { active: null, actives: Array(places).fill(null), conditions: [], team: [] },
      opponent: { active: null, actives: Array(places).fill(null), conditions: [], team: [] },
    };
  }

  sideKey(sideId) {
    return sideId.startsWith(this.viewer) ? 'player' : 'opponent';
  }

  snapshot() {
    const { player, opponent, ...rest } = clone(this.state);
    for (const side of [player, opponent]) {
      delete side.beforeEntry;
      for (const pokemon of side.team) for (const key of ['home', 'abilityChanged', 'transformed', 'beforeFaint', 'used']) delete pokemon[key];
    }
    return { ...rest, player, opponent };
  }

  find(ident) {
    const match = /^(p[12])([a-z]?): (\d+)$/.exec(ident ?? '');
    if (!match) return null;
    const [, side, place, index] = match;
    const key = this.sideKey(side);
    return { key, index: Number(index), position: place ? place.charCodeAt(0) - 97 : undefined, pokemon: this.state[key].team[Number(index)] };
  }

  /** The Pokémon of a side that are on the field. */
  activesOf(key) {
    const { actives, team } = this.state[key];
    return actives.flatMap((index) => team[index] ?? []);
  }

  place(key, position, index) {
    const side = this.state[key];
    side.actives[position] = index;
    side.active = side.actives[0];
  }

  /** Whoever was kept from switching is free once the one that did it is gone. */
  release(key, index) {
    const by = `${key}${index}`;
    for (const pokemon of this.activesOf(key === 'player' ? 'opponent' : 'player')) {
      pokemon.effects = pokemon.effects.filter((effect) => effect.id !== 'trapped' || (this.places > 1 && effect.by !== by));
    }
  }

  addEffect(pokemon, id, ja, more) {
    if (DELAYED_ATTACKS.has(id) || pokemon.effects.some((entry) => entry.id === id)) return;
    pokemon.effects.push({ id, ja, ...more });
  }

  /** Where a move goes: each place that a move with several targets reaches, or the one it is aimed at. */
  targetsOf(ident, spread) {
    const places = typeof spread === 'string' ? spread.split(',') : [/^(p[12][a-z]): /.exec(ident ?? '')?.[1]];
    return places.filter(Boolean).map((place) => ({ side: this.sideKey(place), position: place.charCodeAt(2) - 97 }));
  }

  nameOf(target) {
    return (target.key === 'opponent' ? '相手の' : '') + target.pokemon.ja;
  }

  setSpecies(pokemon, details) {
    const [name, ...rest] = details.split(', ');
    const id = dex.species.get(name).id;
    const { ja, sprite, types } = { ...speciesInfo(id), ...(pokemon.own?.species === id && { ja: pokemon.own.name, types: pokemon.own.types }) };
    Object.assign(pokemon, { species: id, ja, sprite, types: [...types], gender: rest.find((part) => /^[MF]$/.test(part)) ?? null });
    const tera = rest.find((part) => part.startsWith('tera:'));
    if (tera) terastallize(pokemon, toId(tera.slice(5)));
  }

  setCondition(pokemon, condition) {
    const [health, status] = condition.split(' ');
    const [hp, maxHp] = health.split('/').map(Number);
    pokemon.fainted = status === 'fnt';
    pokemon.hp = pokemon.fainted ? 0 : hp;
    if (maxHp) pokemon.maxHp = maxHp;
    // Of the opponent only whole percents are given, so the simulator adds on which side of a half and a fifth it is.
    pokemon.level = { g: 'high', y: 'mid', r: 'low' }[health.at(-1)] ?? null;
    pokemon.status = pokemon.fainted ? null : status ?? null;
  }

  reveal(target, effect) {
    if (!target?.pokemon || !effect) return;
    const { pokemon } = target;
    // An item that was used up is named as the cause of what it did, but it's gone.
    if (effect.kind === 'item' && data.items[effect.id] && !(pokemon.item === null && pokemon.lostItem === effect.id)) pokemon.item = effect.id;
    // じんばいったい shows itself through the two abilities it is made of.
    if (effect.kind === 'ability' && data.abilities[effect.id] && !(pokemon.ability?.startsWith('asone') && PARTS_OF_AS_ONE.has(effect.id))) {
      pokemon.ability = effect.id;
      if (pokemon.home && !pokemon.abilityChanged) pokemon.home.ability = effect.id;
    }
  }

  push(type, target, text, extra) {
    if (!text) return;
    this.events.push({
      type, side: target?.key ?? null, text, ...(this.places > 1 && target?.position >= 0 && { position: target.position }), ...extra, state: this.snapshot(),
    });
  }

  /** Pushes a line made from a template of battleText.js. */
  say(type, target, template, detail, extra) {
    this.push(type, target, fill(template, this.nameOf(target), detail), extra);
  }

  read(lines) {
    for (const line of lines) if (line.startsWith('|')) this.readLine(line);
    return this;
  }

  readLine(line) {
    const [, type, ...rest] = line.split('|');
    const args = [];
    const tags = {};
    for (const part of rest) {
      const tag = /^\[([a-z0-9]+)\] ?(.*)$/.exec(part);
      if (tag) tags[tag[1]] = tag[2] || true;
      else args.push(part);
    }
    const target = this.find(args[0]);
    const from = typeof tags.from === 'string' ? parseEffect(tags.from) : null;
    const of = this.find(tags.of);
    // For healing, [of] is where the HP came from, not whose ability or item it is.
    // A Berry that was thrown or plucked heals someone who never held it.
    const borrowed = type === '-heal' && of && from?.kind === 'item' && from.id !== 'shellbell';
    if (from && !borrowed && !['-ability', '-item', '-enditem'].includes(type)) this.reveal(type === '-heal' ? target : of ?? target, from);
    const context = { args, tags, target, from, of, silent: Boolean(tags.silent) };
    if (from?.kind === 'ability' && ABILITY_FIRST.has(type) && !tags.silent) {
      const owner = of ?? target;
      if (owner?.pokemon) this.push('ability', owner, `${this.nameOf(owner)}の${abilityName(from.name)}！`);
    }
    const handler = HANDLERS[type];
    if (handler) handler.call(this, context);
  }
}

function changeBoost(sign) {
  return function handle({ args: [, stat, amount], target, silent }) {
    const { boosts } = target.pokemon;
    const stages = Number(amount) * sign;
    boosts[stat] = Math.max(-6, Math.min(6, (boosts[stat] ?? 0) + stages));
    if (!boosts[stat]) delete boosts[stat];
    if (silent) return;
    const how = stages === 0 ? 'もう変わらない！'
      : `${Math.abs(stages) >= 3 ? 'ぐぐーんと' : Math.abs(stages) === 2 ? 'ぐーんと' : ''}${stages > 0 ? '上がった！' : '下がった！'}`;
    // Stats that change together are told in one line.
    const last = this.events.at(-1);
    const together = last?.type === 'stat' && last.side === target.key && last.how === how && !last.stats.includes(STAT_NAMES[stat]);
    const stats = [...(together ? last.stats : []), STAT_NAMES[stat]];
    if (together) this.events.pop();
    this.push('stat', target, `${this.nameOf(target)}の${stats.join('と')}が${how}`, { stages, stats, how });
  };
}

/**
 * Whoever was seen fainting is back, so it was a Pokémon in disguise that
 * fainted: gives it what was seen, and takes that back from the other one.
 */
function unmask(side, index) {
  const posed = side.team[index];
  const before = posed.beforeFaint ?? { ...posed, fainted: false };
  const hidden = side.team.filter((pokemon, i) => i !== index && !pokemon.fainted && data.species[pokemon.species]?.abilities.includes('illusion'));
  // An original can have any ability, so one that is known for it is likelier.
  hidden.sort((a, b) => Number(isOriginal(a.species)) - Number(isOriginal(b.species)));
  const holder = hidden.find(({ seen }) => !seen) ?? hidden[0];
  if (holder) {
    Object.assign(holder, {
      seen: true, fainted: true, hp: 0, status: null, ability: 'illusion', item: posed.item ?? holder.item,
      moves: [...new Set([...holder.moves, ...posed.used])].slice(0, 4),
    });
  }
  side.team[index] = before;
}

function enter({ args: [, details, condition], target, from }, how) {
  const side = this.state[target.key];
  const { position } = target;
  const before = side.actives[position];
  const previous = side.team[before];
  let passed = { boosts: {}, effects: [] };
  if (previous) {
    if (from?.id === 'batonpass') passed = { boosts: previous.boosts, effects: previous.effects.filter(({ id }) => !dex.conditions.get(id).noCopy) };
    if (from?.id === 'shedtail') passed.effects = previous.effects.filter(({ id }) => id === 'substitute');
    // Leaving the field undoes Transform and changed types, forms and abilities.
    Object.assign(previous, previous.home, { boosts: {}, effects: [], home: undefined, abilityChanged: false, transformed: false });
  }
  if (side.team[target.index]?.fainted) unmask(side, target.index);
  this.release(target.key, before);
  this.place(target.key, position, target.index);
  const known = side.team[target.index];
  // Kept in case this turns out to be another Pokémon in disguise.
  side.beforeEntry = { ...side.beforeEntry, [position]: clone(known) };
  side.team[target.index] = { moves: [], item: null, ability: null, ...known, ...passed, used: [], seen: true };
  const pokemon = side.team[target.index];
  this.setSpecies(pokemon, details);
  this.setCondition(pokemon, condition);
  const text = how === 'drag' ? `${this.nameOf({ ...target, pokemon })}が引きずり出された！`
    : target.key === 'player' ? `${pokemon.ja}、出番だ！` : `相手は${pokemon.ja}を出してきた！`;
  this.push('switch', target, text);
}

function loseItem({ args: [, item], target, tags, from, of, silent }) {
  const id = toId(item);
  if (data.items[id]) Object.assign(target.pokemon, { item: null, lostItem: id });
  if (silent) return;
  const name = data.items[id]?.ja ?? item;
  const text = tags.eat ? `${this.nameOf(target)}は${name}を食べた！`
    : from?.id === 'stealeat' && of ? `${this.nameOf(of)}は${this.nameOf(target)}の${name}を食べた！`
    : from?.kind === 'move' ? `${this.nameOf(target)}は${name}を失った！`
      : `${this.nameOf(target)}の${name}が発動した！`;
  this.push('item', target, text);
}

function changeHp({ args: [, condition], target, tags, from, of, silent }) {
  const before = target.pokemon.hp;
  this.setCondition(target.pokemon, condition);
  if (silent) return;
  const amount = target.pokemon.hp - before;
  if (amount === 0) return;
  const name = this.nameOf(target);
  const cause = tags.from === 'drain' || !tags.from ? null
    : effectName(tags.from);
  const owner = of && of.key !== target.key ? `${this.nameOf(of)}の` : '';
  const unit = target.pokemon.maxHp === 100 && target.key === 'opponent' ? '%' : '';
  const text = amount >= 0
    ? `${cause ? `${cause}で` : ''}${name}のHPが${amount}${unit}回復した！`
    : `${cause ? `${owner}${cause}で` : ''}${name}に${-amount}${unit}のダメージ！`;
  this.push(amount >= 0 ? 'heal' : 'damage', target, text, { amount: Math.abs(amount), indirect: Boolean(from ?? cause) });
}

const HANDLERS = {
  poke({ args: [sideId, details] }) {
    const key = this.sideKey(sideId);
    const { team } = this.state[key];
    const { species: original, ...chosen } = this.originals[key][team.length] ?? {};
    const pokemon = { ...(isOriginal(original) && { own: { species: original, ...ownOf({ species: original, ...chosen }) } }), seen: false, hp: 100, maxHp: 100, status: null, fainted: false, boosts: {}, effects: [], moves: [], used: [], item: null, ability: null };
    this.setSpecies(pokemon, details);
    if (sideId === this.viewer) {
      const { species, item, ability } = this.ownTeam[team.length] ?? {};
      if (species) this.setSpecies(pokemon, `${data.species[species].name}, ${details}`);
      Object.assign(pokemon, { item: item ?? null, ability: ability ?? null });
    } else if (details.split(', ')[0].endsWith('-*')) {
      // Which of its forms it is can't be told yet, so neither can what sets them apart.
      const { num } = data.species[pokemon.species];
      const forms = Object.values(data.species).filter((entry) => entry.num === num);
      pokemon.types = pokemon.types.filter((type) => forms.every(({ types }) => types.includes(type)));
    }
    team.push(pokemon);
  },
  turn({ args: [turn] }) {
    this.state.turn = Number(turn);
    this.push('turn', null, `ターン ${turn}`);
  },
  upkeep() {
    for (const side of [this.state.player, this.state.opponent]) {
      for (const condition of side.conditions) if (condition.turns) condition.turns -= 1;
    }
    for (const field of this.state.fields) if (field.turns) field.turns -= 1;
  },
  switch(context) { enter.call(this, context, 'switch'); },
  drag(context) { enter.call(this, context, 'drag'); },
  swap({ args: [, place], target }) {
    const { actives, beforeEntry } = this.state[target.key];
    const [from, to] = [actives.indexOf(target.index), Number(place)];
    if (beforeEntry) [beforeEntry[from], beforeEntry[to]] = [beforeEntry[to], beforeEntry[from]];
    const other = actives[to];
    this.place(target.key, to, target.index);
    this.place(target.key, from, other);
    this.push('switch', { ...target, position: to }, `${this.nameOf(target)}は味方と場所を入れ替わった！`);
  },
  replace({ args: [, details], target }) {
    // What was seen since the switch happened to this Pokémon, not to the one it posed as.
    const side = this.state[target.key];
    const { position } = target;
    const posing = side.actives[position];
    const beforeEntry = side.beforeEntry?.[position];
    const disguise = side.team[posing];
    const { hp, maxHp, status, fainted, boosts, effects } = disguise;
    const before = beforeEntry ?? disguise;
    const pokemon = side.team[target.index];
    Object.assign(pokemon, {
      hp, maxHp, status, fainted, boosts, effects, moves: [...new Set([...pokemon.moves, ...disguise.used])].slice(0, 4), used: disguise.used, seen: true,
      ability: 'illusion', item: disguise.item === before.item ? pokemon.item : disguise.item,
    });
    this.setSpecies(pokemon, details);
    if (posing !== target.index && beforeEntry) side.team[posing] = beforeEntry;
    this.place(target.key, position, target.index);
    this.push('form', target, `変装が解けて、${this.nameOf(target)}が正体を現した！`);
  },
  detailschange({ args: [, details], target: { pokemon } }) {
    this.changedFrom = pokemon.ja;
    this.setSpecies(pokemon, details);
    const { species, ja, sprite, types } = pokemon;
    if (pokemon.home) Object.assign(pokemon.home, { species, ja, sprite, types: [...types] });
  },
  '-formechange'({ args: [, details], target }) {
    const before = target.pokemon.species;
    rememberHome(target.pokemon);
    this.setSpecies(target.pokemon, details);
    if (before !== target.pokemon.species) this.push('form', target, `${this.nameOf(target)}の姿が変わった！`);
  },
  '-mega'({ args: [, , stone], target }) {
    this.reveal(target, { kind: 'item', id: toId(stone) });
    const mega = data.megas[target.pokemon.species];
    if (mega) this.reveal(target, { kind: 'ability', id: mega.ability });
    this.state[target.key].megaUsed = true;
    this.push('mega', target, `${target.key === 'opponent' ? '相手の' : ''}${this.changedFrom}は${target.pokemon.ja}にメガシンカした！`);
  },
  '-primal'({ args: [, item], target }) {
    this.reveal(target, { kind: 'item', id: toId(item) });
    this.push('form', target, `${target.key === 'opponent' ? '相手の' : ''}${this.changedFrom}は${target.pokemon.ja}の姿になった！`);
  },
  '-terastallize'({ args: [, type], target }) {
    terastallize(target.pokemon, toId(type));
    this.state[target.key].teraUsed = true;
    this.push('tera', target, `${this.nameOf(target)}は${TYPE_NAMES[toId(type)]}タイプにテラスタルした！`, { tera: toId(type) });
  },
  '-transform'({ target, args: [, into] }) {
    const copied = this.find(into)?.pokemon;
    if (!copied) return;
    // An ability that only an original can have isn't copied.
    if (!isOwnAbility(copied.ability) || target.pokemon.own) changeAbility(target.pokemon, copied.ability);
    Object.assign(target.pokemon, { transformed: true, sprite: copied.sprite, types: [...copied.types], boosts: { ...copied.boosts } });
    this.push('form', target, `${this.nameOf(target)}は${copied.ja}に変身した！`);
  },
  move({ args: [, name, into], target, tags }) {
    const id = toId(name);
    this.lastUser = target;
    // Moves called by another move, such as Metronome, aren't part of its set.
    if (!tags.from && data.moves[id] && !target.pokemon.transformed) {
      if (!target.pokemon.moves.includes(id)) target.pokemon.moves.push(id);
      target.pokemon.used.push(id); // since it came in, in case this is a disguise
    }
    this.push('move', target, `${this.nameOf(target)}の${data.moves[id]?.ja ?? (id === 'struggle' ? 'わるあがき' : name)}！`, { move: id, ...(this.places > 1 && { targets: this.targetsOf(into, tags.spread) }) });
    if (tags.notarget) this.push('notice', target, 'しかし、相手がいない……');
  },
  cant({ args: [, reason, move], target: named, of }) {
    const { kind, id, name: cause } = parseEffect(reason);
    this.reveal(named, { kind, id });
    if (kind === 'ability') this.push('ability', named, `${this.nameOf(named)}の${abilityName(cause)}！`);
    // An ability that stops others is named first, and the one it stopped in [of].
    const target = of ?? named;
    const name = this.nameOf(target);
    const texts = {
      par: `${name}は体がしびれて動けない！`, slp: `${name}は眠り続けている……`, frz: `${name}は凍って動けない！`,
      flinch: `${name}はひるんで動けない！`, recharge: `${name}は反動で動けない！`, attract: `${name}はメロメロで動けない！`,
      truant: `${name}はなまけている……`, nopp: `${name}の技のPPがない！`, focuspunch: `${name}は集中が途切れて動けない！`,
    };
    const blocked = move && data.moves[toId(move)] ? `${name}は${data.moves[toId(move)].ja}を出せない！` : `${name}は動けない！`;
    this.push('cant', target, texts[id] ?? blocked, { reason: id });
  },
  faint({ target }) {
    Object.assign(target.pokemon, { hp: 0, fainted: true, status: null, beforeFaint: this.state[target.key].beforeEntry?.[target.position] });
    this.release(target.key, target.index);
    this.push('faint', target, `${this.nameOf(target)}は倒れた！`);
  },
  '-damage': changeHp,
  '-heal': changeHp,
  '-sethp': changeHp,
  '-status'({ args: [, status], target, silent }) {
    target.pokemon.status = status;
    if (!silent) this.push('status', target, `${this.nameOf(target)}は${STATUS_NAMES[status]}状態になった！`, { status });
  },
  '-curestatus'({ args: [, status], target, silent }) {
    if (!target?.pokemon) return;
    target.pokemon.status = null;
    if (!silent) this.push('status', target, status === 'slp' ? `${this.nameOf(target)}は目を覚ました！` : `${this.nameOf(target)}の${STATUS_NAMES[status]}が治った！`);
  },
  '-cureteam'({ target }) {
    for (const pokemon of this.state[target.key].team) if (pokemon) pokemon.status = null;
    this.push('status', target, `${target.key === 'opponent' ? '相手' : '味方'}全員の状態異常が治った！`);
  },
  '-boost': changeBoost(1),
  '-unboost': changeBoost(-1),
  '-setboost'({ args: [, stat, amount], target }) {
    target.pokemon.boosts[stat] = Number(amount);
    this.push('stat', target, `${this.nameOf(target)}の${STAT_NAMES[stat]}が最大まで上がった！`, { stages: 6 });
  },
  '-clearboost'({ target }) { target.pokemon.boosts = {}; this.push('stat', target, `${this.nameOf(target)}の能力変化が元に戻った！`); },
  '-clearallboost'() {
    for (const pokemon of [...this.activesOf('player'), ...this.activesOf('opponent')]) pokemon.boosts = {};
    this.push('stat', null, '全員の能力変化が元に戻った！');
  },
  '-clearpositiveboost'({ target }) {
    const { boosts } = target.pokemon;
    for (const stat of Object.keys(boosts)) if (boosts[stat] > 0) delete boosts[stat];
    this.push('stat', target, `${this.nameOf(target)}の上がった能力が元に戻った！`);
  },
  '-clearnegativeboost'({ target, silent }) {
    const { boosts } = target.pokemon;
    for (const stat of Object.keys(boosts)) if (boosts[stat] < 0) delete boosts[stat];
    if (!silent) this.push('stat', target, `${this.nameOf(target)}の下がった能力が元に戻った！`);
  },
  '-invertboost'({ target }) {
    const { boosts } = target.pokemon;
    for (const stat of Object.keys(boosts)) boosts[stat] *= -1;
    this.push('stat', target, `${this.nameOf(target)}の能力変化が逆になった！`);
  },
  '-swapboost'({ args: [, other, stats], target }) {
    const second = this.find(other);
    for (const stat of stats ? stats.split(', ') : Object.keys(STAT_NAMES)) {
      const [a, b] = [target.pokemon.boosts[stat], second.pokemon.boosts[stat]];
      if (b) target.pokemon.boosts[stat] = b; else delete target.pokemon.boosts[stat];
      if (a) second.pokemon.boosts[stat] = a; else delete second.pokemon.boosts[stat];
    }
    this.push('stat', target, `${this.nameOf(target)}は能力変化を入れ替えた！`);
  },
  '-copyboost'({ args: [, other], target }) {
    target.pokemon.boosts = { ...this.find(other).pokemon.boosts };
    this.push('stat', target, `${this.nameOf(target)}は能力変化を写し取った！`);
  },
  '-weather'({ args: [name], tags, of }) {
    const id = toId(name);
    if (id === 'none') {
      if (this.state.weather) this.push('field', null, `${this.state.weather.ja}がおさまった！`);
      this.state.weather = null;
    } else if (tags.upkeep) {
      if (this.state.weather?.turns) this.state.weather.turns -= 1;
    } else {
      const info = WEATHER[id] ?? { ja: name };
      // An extended duration is only known when the item that extends it is.
      const extended = info.item && (of ?? this.lastUser)?.pokemon.item === info.item;
      this.state.weather = { id, ja: info.ja, turns: extended ? 8 : 5 };
      this.push('field', of, `${of && tags.from ? `${this.nameOf(of)}の${effectName(tags.from)}で` : ''}天気が${info.ja}になった！`);
    }
  },
  '-fieldstart'({ args: [name], of }) {
    const { id } = parseEffect(name);
    if (TERRAINS.has(id)) this.state.fields = this.state.fields.filter((field) => !TERRAINS.has(field.id));
    this.state.fields.push({ id, ja: effectName(name), turns: (of ?? this.lastUser)?.pokemon.item === 'terrainextender' && TERRAINS.has(id) ? 8 : 5 });
    this.push('field', of, FIELD_START[id] ? fill(FIELD_START[id], '') : `${effectName(name)}が広がった！`);
  },
  '-fieldend'({ args: [name] }) {
    const { id } = parseEffect(name);
    this.state.fields = this.state.fields.filter((field) => field.id !== id);
    this.push('field', null, FIELD_END[id] ?? `${effectName(name)}の効果が消えた！`);
  },
  '-sidestart'({ args: [sideId, name] }) {
    const key = this.sideKey(sideId);
    const { id } = parseEffect(name);
    const info = SIDE_CONDITIONS[id] ?? { ja: effectName(name) };
    const { conditions } = this.state[key];
    const existing = conditions.find((condition) => condition.id === id);
    if (existing) existing.layers = Math.min((existing.layers ?? 1) + 1, info.layers ?? 1);
    else {
      const user = this.places > 1 && this.lastUser?.key === key ? this.lastUser.pokemon : this.activesOf(key)[0];
      const extended = info.screen && user?.item === 'lightclay';
      conditions.push({ id, ja: info.ja, ...(info.turns && { turns: extended ? 8 : info.turns }), ...(info.layers && { layers: 1 }) });
    }
    this.push('field', { key }, `${key === 'player' ? '味方' : '相手'}の場に${info.ja}！`);
  },
  '-sideend'({ args: [sideId, name] }) {
    const key = this.sideKey(sideId);
    const { id } = parseEffect(name);
    this.state[key].conditions = this.state[key].conditions.filter((condition) => condition.id !== id);
    this.push('field', { key }, `${key === 'player' ? '味方' : '相手'}の場の${effectName(name)}が消えた！`);
  },
  '-swapsideconditions'() {
    const { player, opponent } = this.state;
    [player.conditions, opponent.conditions] = [opponent.conditions, player.conditions];
    this.push('field', null, 'お互いの場の状態が入れ替わった！');
  },
  '-start'({ args: [, name, detail], target, from, tags, silent }) {
    const effect = parseEffect(name);
    if (effect.kind === 'ability') this.reveal(target, effect);
    if (effect.id === 'typechange') {
      const types = from?.id === 'reflecttype' ? this.find(tags.of)?.pokemon.types : detail?.split('/').map((type) => type.toLowerCase()).filter((type) => TYPE_NAMES[type]);
      if (types) {
        rememberHome(target.pokemon);
        target.pokemon.types = [...types];
      }
      if (silent) return;
      this.push('form', target, `${this.nameOf(target)}${types?.length === 0 ? 'のタイプがなくなった！' : `は${target.pokemon.types.map((type) => TYPE_NAMES[type]).join('・')}タイプに変わった！`}`);
      return;
    }
    if (PARADOX.test(effect.id)) {
      this.addEffect(target.pokemon, effect.id, effectName(name));
      const [, ability, stat] = PARADOX.exec(effect.id);
      this.push('effect', target, `${this.nameOf(target)}は${data.abilities[ability]}で${STAT_NAMES[stat]}が高まった！`);
      return;
    }
    if (effect.id === 'typeadd') {
      const type = detail.toLowerCase();
      rememberHome(target.pokemon);
      target.pokemon.types = [...new Set([...target.pokemon.types, type])];
      this.push('form', target, `${this.nameOf(target)}に${TYPE_NAMES[type] ?? type}タイプが追加された！`);
      return;
    }
    const label = effectName(name);
    const { effects } = target.pokemon;
    // These count up or down, so the new number replaces the old one.
    const counter = /^(perish|stockpile)\d$/.exec(effect.id)?.[1];
    if (counter) target.pokemon.effects = effects.filter((entry) => !entry.id.startsWith(counter));
    this.addEffect(target.pokemon, effect.id, label);
    if (silent || tags.upkeep) return;
    this.say('effect', target, START[effect.id] ?? '{0}は{1}の状態になった！', effect.id === 'disable' ? moveName(detail) : label, { effect: effect.id });
  },
  '-end'({ args: [, name], target, silent }) {
    if (!target?.pokemon) return;
    const { id } = parseEffect(name);
    if (id === 'typechange' && target.pokemon.home && !target.pokemon.transformed) target.pokemon.types = [...target.pokemon.home.types];
    target.pokemon.effects = target.pokemon.effects.filter((entry) => entry.id !== id && !(id === 'stockpile' && /^stockpile\d$/.test(entry.id)) && PARADOX.exec(entry.id)?.[1] !== id);
    if (!silent) this.say('effect', target, END[id] ?? '{0}の{1}の効果が切れた！', effectName(name));
  },
  '-singleturn'({ args: [, name], target }) {
    this.say('guard', target, STANCE[parseEffect(name).id] ?? '{0}は{1}の構え！', effectName(name));
  },
  '-singlemove'({ args: [, name], target, silent }) {
    if (!silent) this.say('effect', target, STANCE[parseEffect(name).id] ?? '{0}は{1}の構え！', effectName(name));
  },
  '-activate'({ args: [, name, detail, other], target, tags, of }) {
    if (!target || !name) return;
    const effect = parseEffect(name);
    if (dex.moves.get(effect.id).volatileStatus === 'partiallytrapped') this.addEffect(target.pokemon, effect.id, effectName(name));
    if (effect.id === 'trapped') this.addEffect(target.pokemon, 'trapped', EFFECTS.trapped, this.places > 1 && this.lastUser && { by: `${this.lastUser.key}${this.lastUser.index}` });
    if (tags.ability && this.find(detail)) changeAbility(this.find(detail).pokemon, effect.name, tags.ability);
    if (effect.id === 'skillswap' && detail && of) {
      changeAbility(target.pokemon, detail, other);
      changeAbility(of.pokemon, other, detail);
    }
    this.reveal(target, effect);
    if (effect.id === 'poltergeist') this.reveal(target, { kind: 'item', id: toId(detail) });
    const type = ['protect', 'substitute', 'endure'].includes(effect.id) ? 'guard' : 'effect';
    this.say(type, target, ACTIVATE[effect.id] ?? '{0}の{1}！', ['spite', 'eeriespell'].includes(effect.id) ? moveName(detail)
      : effect.id === 'poltergeist' ? data.items[toId(detail)]?.ja ?? '持ち物' : effectName(name));
  },
  '-block'({ args: [, name], target }) {
    this.reveal(target, parseEffect(name));
    this.push('guard', target, `${this.nameOf(target)}は${effectName(name)}で防いだ！`);
  },
  '-ability'({ args: [, shown, before], target, of, from }) {
    const name = shown === 'As One' ? `As One (${target.pokemon.species.endsWith('ice') ? 'Glastrier' : 'Spectrier'})` : shown;
    if (from) changeAbility(target.pokemon, name, before);
    else this.reveal(target, { kind: 'ability', id: toId(name) });
    if (from?.id === 'trace') this.reveal(of, { kind: 'ability', id: toId(name) });
    this.push('ability', target, `${this.nameOf(target)}の${abilityName(name)}！`);
  },
  '-endability'({ target }) { changeAbility(target.pokemon, ''); this.addEffect(target.pokemon, 'gastroacid', '特性なし'); this.push('ability', target, `${this.nameOf(target)}の特性が消えた！`); },
  '-item'({ args: [, name], target, from, of }) {
    const id = toId(name);
    delete target.pokemon.lostItem;
    this.reveal(target, { kind: 'item', id });
    if (from?.kind === 'ability') this.reveal(from.id === 'frisk' ? of : target, from);
    const item = data.items[id]?.ja ?? name;
    if (from && STEALS.has(from.id) && of) {
      // Pickpocket's line names the thief twice, once as [of].
      if (from.id !== 'pickpocket') Object.assign(of.pokemon, { item: null, lostItem: id });
      const other = target.key === 'player' ? 'opponent' : 'player';
      const victim = from.id !== 'pickpocket' ? of : this.places > 1 && this.lastUser ? this.lastUser : { key: other, pokemon: this.activesOf(other)[0] };
      this.push('item', target, `${this.nameOf(target)}は${this.nameOf(victim)}から${item}を奪った！`);
    } else if (['trick', 'switcheroo'].includes(from?.id)) this.push('item', target, `${this.nameOf(target)}は${item}を受け取った！`);
    else if (['recycle', 'harvest', 'pickup'].includes(from?.id)) this.push('item', target, `${this.nameOf(target)}は${item}を${from.id === 'pickup' ? '拾った' : '取り戻した'}！`);
    else this.push('item', target, `${this.nameOf(target)}の持ち物は${item}！`);
  },
  '-enditem': loseItem,
  '-crit'({ target }) { this.push('critical', target, '急所に命中！'); },
  '-supereffective'({ args: [, level], target }) {
    this.push('effectiveness', target, Number(level) >= 2 ? '効果は超ばつぐん！' : '効果ばつぐん！', { effectiveness: Number(level) >= 2 ? 4 : 2 });
  },
  '-resisted'({ args: [, level], target }) {
    this.push('effectiveness', target, Number(level) >= 2 ? '効果はかなり薄い……' : '効果はいまひとつ……', { effectiveness: Number(level) >= 2 ? 0.25 : 0.5 });
  },
  '-immune'({ target }) { this.push('effectiveness', target, `${this.nameOf(target)}には効かない……`, { effectiveness: 0 }); },
  '-miss'({ args: [, other], target }) {
    const dodger = this.find(other);
    this.push('miss', target, dodger ? `${this.nameOf(dodger)}には当たらなかった！` : '攻撃は当たらなかった！');
  },
  '-fail'({ args: [, what], target }) {
    this.push('fail', target, what === 'unboost' ? `${this.nameOf(target)}の能力は下がらない！` : 'しかし、うまくいかなかった！');
  },
  '-nothing'() { this.push('fail', null, 'しかし、何も起こらない！'); },
  '-zbroken'({ target }) { this.push('guard', target, `${this.nameOf(target)}は攻撃を防ぎきれなかった！`); },
  '-notarget'({ target }) { this.push('fail', target, 'しかし、相手がいない……'); },
  '-ohko'({ target }) { this.push('critical', target, '一撃で倒した！'); },
  '-prepare'({ args: [, name], target }) { this.push('effect', target, `${this.nameOf(target)}は${effectName(name)}の準備をしている！`); },
  '-hitcount'({ args: [, count], target }) { this.push('notice', target, `${count}回当たった！`); },
  '-fieldactivate'({ args: [name] }) { this.push('field', null, `${effectName(name)}！`); },
};

module.exports = { BattleLog, WEATHER, STATUS_NAMES, speciesInfo, toId };
