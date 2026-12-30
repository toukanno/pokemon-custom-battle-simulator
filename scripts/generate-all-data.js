/**
 * Writes src/champions/data-all.json: what the mode with every Pokémon adds to
 * data.json. Run it after generate-champions-data.js, in the same way:
 *
 *   node scripts/generate-all-data.js <directory with PokeAPI's CSV files>
 *
 * Besides the files listed there it needs pokemon_forms and pokemon_form_names.
 * A Pokémon that isn't in the regulation learns what it learns in the newest
 * main-series game it appears in.
 */
const { Dex } = require('@pkmn/sim');
const { dex } = require('../src/champions/dex');
const data = require('../src/champions/data.json');
const { merge } = require('../src/champions/merge');
const { recommendSet } = require('../src/champions/recommend');
const { typeMultiplier } = require('../src/champions/matchup');
const { countedSet, rankAll } = require('../src/champions/usageAll');
const base = require('./descriptions');
const more = require('./descriptions-all');
const { readNames, nameOf, noteOf, classify, describeSpecies, moveEntry, writeData, FORM_LABELS, toId } = require('./generate-champions-data');

const mainSeries = Dex.forGen(9);

// These differ from another entry only in looks or by a trifle.
const SAME = new Set(`
  basculinbluestriped basculinwhitestriped keldeoresolute vivillonfancy vivillonpokeball rockruffdusk magearnaoriginal sinisteaantique
  polteageistantique zarudedada mausholdfour dudunsparcethreesegment poltchageistartisan sinistchamasterpiece
`.trim().split(/\s+/));
const COSTUMES = /^(pikachu|pichu).+|^(arceus|silvally|genesect).+/;
const NOT_LISTED = /^(Totem|.*-Totem|Gmax|.*-Gmax|Starter|Eternamax)$/;
// Listed on their own, although the simulator treats them as forms taken in battle.
const CROWNED = { zaciancrowned: 'けんのおう', zamazentacrowned: 'たてのおう' };
const SIGNATURE = { zaciancrowned: ['ironhead', 'behemothblade'], zamazentacrowned: ['ironhead', 'behemothbash'] };
const OWN_LABELS = {
  ...CROWNED, Therian: 'れいじゅう', Paldea: 'パルデア', kyuremblack: 'ブラック', kyuremwhite: 'ホワイト', necrozmaduskmane: 'たそがれのたてがみ', necrozmadawnwings: 'あかつきのつばさ',
  ogerponwellspring: 'いどのめん', ogerponhearthflame: 'かまどのめん', ogerponcornerstone: 'いしずえのめん', hoopaunbound: 'ときはなたれし',
  calyrexice: 'はくば', calyrexshadow: 'こくば', zygarde10: '10%',
};
// PokeAPI's names for forms that the simulator calls something else.
const SPRITES = {
  darmanitangalar: 'darmanitangalarstandard', necrozmaduskmane: 'necrozmadusk', necrozmadawnwings: 'necrozmadawn', oinkolognef: 'oinkolognefemale',
  ogerponwellspring: 'ogerponwellspringmask', ogerponhearthflame: 'ogerponhearthflamemask', ogerponcornerstone: 'ogerponcornerstonemask',
  ogerponwellspringtera: 'ogerponwellspringmask', ogerponhearthflametera: 'ogerponhearthflamemask', ogerponcornerstonetera: 'ogerponcornerstonemask',
  miniormeteor: 'miniorredmeteor', minior: 'miniorred',
};

// Items that do nothing for anyone else.
const ONE_USE = {
  blueorb: ['kyogre'], redorb: ['groudon'], adamantorb: ['dialga'], lustrousorb: ['palkia'], griseousorb: ['giratina'], souldew: ['latios', 'latias'],
};

const LEFT_OUT_MOVES = new Set(['frustration', 'sketch']);
const SKETCHED = (move) => !move.flags.nosketch && !['struggle', 'hiddenpower', 'return'].includes(move.id);

const TYPES = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];
const title = (type) => type[0].toUpperCase() + type.slice(1);

const isListed = (species) => species.num > 0 && !species.isCosmeticForme && (!species.battleOnly || CROWNED[species.id]) &&
  !data.species[species.id] && !SAME.has(species.id) && !COSTUMES.test(species.id) && !NOT_LISTED.test(species.forme) &&
  !/^(.*-)?(Mega|Primal)(-[XYZ])?$/.test(species.forme) && !['CAP', 'Custom', 'Unobtainable'].includes(species.isNonstandard);

function learnsetOf(species) {
  const own = mainSeries.species.getLearnsetData(species.id).learnset;
  if (species.baseSpecies === species.name || (own && !species.changesFrom && !species.battleOnly)) return own ?? {};
  return { ...mainSeries.species.getLearnsetData(mainSeries.species.get(species.baseSpecies).id).learnset, ...own };
}

/** Every move of the newest generation a Pokémon has been in, those of earlier stages included. */
function movesOf(species) {
  const stages = [];
  for (let stage = species; stage?.exists; stage = stage.prevo ? mainSeries.species.get(stage.prevo) : null) stages.push(learnsetOf(stage));
  const newest = Math.max(...Object.values(stages[0]).flat().map((source) => Number(source[0])));
  const ids = stages.flatMap((learnset) => Object.entries(learnset).filter(([, sources]) => sources.some((source) => Number(source[0]) === newest)).map(([id]) => id));
  return new Set(ids.filter((id) => {
    const move = dex.moves.get(id);
    return move.exists && !move.isZ && !move.isMax;
  }));
}

/** A default Tera type: what makes the usual attack stronger, or for a wall the type that resists most of what hits it. */
function teraFor(species, set) {
  const attacks = set.moves.map((id) => dex.moves.get(id)).filter(({ category }) => category !== 'Status');
  const own = species.types;
  if ((set.points.atk ?? set.points.spa ?? 0) >= 32) {
    const main = attacks.find(({ type }) => own.includes(type.toLowerCase())) ?? attacks[0];
    if (main) return main.type.toLowerCase();
  }
  const weak = TYPES.filter((type) => typeMultiplier(title(type), own.map(title)) > 1);
  const worst = (type) => weak.reduce((sum, attack) => sum + typeMultiplier(title(attack), [title(type)]), 0);
  return ['fairy', 'water', 'steel', 'ghost', 'poison', 'dark'].sort((a, b) => worst(a) - worst(b))[0];
}

function generate(csvDirectory) {
  const names = readNames(csvDirectory);
  for (const [id, from] of Object.entries(SPRITES)) names.sprites[id] = names.sprites[from];
  // One name in the game for what the simulator tells apart by mask.
  for (const mask of ['teal', 'wellspring', 'hearthflame', 'cornerstone']) names.abilities[`embodyaspect${mask}`] = 'おもかげやどし';
  names.moves.visegrip = names.moves.vicegrip;
  const formNames = names.forms();
  const abilityNotes = { ...base.ABILITIES, ...more.ABILITIES };
  const extra = { rank: [], species: {}, forms: {}, megas: {}, moves: {}, abilities: {}, abilityNotes: {}, items: {}, tera: {}, learnTeraBlast: [] };

  const addAbility = (name) => {
    const { id } = dex.abilities.get(name);
    if (!data.abilities[id]) {
      extra.abilities[id] = nameOf(names.abilities, id);
      extra.abilityNotes[id] = noteOf(abilityNotes, id);
    }
    return id;
  };
  const nameWithForm = (species) => {
    const ja = nameOf(names.species, species.num);
    if (!species.forme) return ja;
    const label = OWN_LABELS[species.id] ?? OWN_LABELS[species.forme] ?? FORM_LABELS[species.forme] ?? formNames[species.id];
    if (!label) throw new Error(`No label for ${species.name}`);
    return `${ja}（${label.replace(/(フォルム|のすがた)$/, '')}）`;
  };

  // ---- Items: everything with a use in battle, by its description ----
  const forms = (item) => item.megaStone && Object.fromEntries(Object.entries(item.megaStone).map(([from, to]) => [dex.species.get(from).id, dex.species.get(to).id]));
  for (const item of dex.items.all()) {
    if (data.items[item.id] || !item.exists) continue;
    const mega = item.isNonstandard === 'Past' || !item.isNonstandard ? forms(item) : null;
    if (!mega && !more.ITEMS[item.id]) continue;
    extra.items[item.id] = {
      ja: nameOf(names.items, item.id), sprite: names.itemSprites[item.id] ?? null,
      ...(mega ? { mega } : { note: more.ITEMS[item.id] }),
    };
  }
  for (const species of dex.species.all()) {
    const isMega = /^(.*-)?Mega(-([XYZ]))?$/.exec(species.forme);
    if (isMega && Object.values(extra.items).some(({ mega }) => Object.values(mega ?? {}).includes(species.id))) {
      extra.megas[species.id] = { ...describeSpecies(species, names.sprites), ja: `メガ${nameOf(names.species, species.num)}${isMega[3] ?? ''}`, ability: addAbility(species.abilities[0]) };
    }
  }

  // ---- Pokémon ----
  const listed = dex.species.all().filter(isListed);
  for (const species of listed) {
    const moves = movesOf(species);
    if (SIGNATURE[species.id]) { moves.delete(SIGNATURE[species.id][0]); moves.add(SIGNATURE[species.id][1]); }
    // Without a machine for it, as in older games, Protect stands in for having learnt machines at all.
    if (moves.has('protect')) moves.add('terablast');
    const needs = (species.requiredItems ?? []).map(toId).filter((id) => extra.items[id]);
    extra.species[species.id] = {
      num: species.num, ...classify(species), ...describeSpecies(species, names.sprites), ja: nameWithForm(species),
      abilities: [...new Set(Object.values(species.abilities))].map(addAbility),
      moves: [...moves].filter((id) => !LEFT_OUT_MOVES.has(id)),
      ...(needs.length > 0 && { items: needs.slice(0, 1) }),
      ...(species.requiredTeraType && { tera: species.requiredTeraType.toLowerCase() }),
    };
    for (const id of needs.slice(0, 1)) extra.items[id].users = [species.id];
  }
  for (const [id, users] of Object.entries(ONE_USE)) extra.items[id].users = users;
  // Forms that such a Pokémon takes in battle, for their names and pictures.
  for (const species of dex.species.all()) {
    if (!species.battleOnly && species.forme !== 'Primal') continue;
    const from = dex.species.get(species.baseSpecies).id;
    if (!extra.species[from] || extra.species[species.id] || species.isNonstandard === 'CAP' || /Gmax|Mega|Ultra/.test(species.forme)) continue;
    extra.forms[species.id] = {
      ...describeSpecies(species, names.sprites), ja: species.forme === 'Primal' ? `ゲンシ${extra.species[from].ja}` : extra.species[from].ja,
      abilities: Object.values(species.abilities).map(addAbility),
    };
  }

  // ---- Moves ----
  const learnt = new Set(Object.values(extra.species).flatMap(({ moves }) => moves));
  for (const id of learnt) {
    if (data.moves[id]) continue;
    const move = dex.moves.get(id);
    const note = more.MOVES[id] ?? base.describeMove(move);
    extra.moves[id] = moveEntry(move, nameOf(names.moves, id), note);
  }
  extra.species.smeargle.moves = [...Object.keys(data.moves), ...Object.keys(extra.moves)].filter((id) => SKETCHED(dex.moves.get(id)));
  extra.learnTeraBlast = Object.entries(data.species).filter(([, { moves }]) => moves.includes('protect')).map(([id]) => id);

  // ---- Default sets ----
  const all = merge(data, extra);
  for (const [id, species] of Object.entries(extra.species)) {
    const { tera, ...set } = countedSet(id) ?? recommendSet(id, all);
    if (species.items) set.items = species.items;
    const unfit = [...set.moves.filter((move) => !species.moves.includes(move)), ...set.items.filter((item) => !all.items[item])];
    if (unfit.length || !species.abilities.includes(set.ability)) throw new Error(`${id} can't have ${unfit} ${set.ability}`);
    // What has a stage left to grow into takes hits best with its own item.
    if (!countedSet(id) && dex.species.get(id).evos.length > 0 && !species.items) set.items = ['eviolite', ...set.items].slice(0, 4);
    species.set = set;
    extra.tera[id] = species.tera ?? tera ?? teraFor(species, set);
    for (const [stone, { mega }] of Object.entries(extra.items)) {
      if (mega?.[id]) (species.megaSets ??= {})[stone] = recommendSet(id, all, mega[id], stone);
    }
  }
  for (const [id, species] of Object.entries(data.species)) extra.tera[id] = teraFor(species, species.set);
  extra.rank = rankAll();
  const missing = extra.rank.filter((id) => !all.species[id]);
  if (missing.length) throw new Error(`Unknown in the ranking: ${missing}`);
  return extra;
}

if (require.main === module) {
  if (!process.argv[2]) throw new Error('Pass the directory that holds the PokeAPI CSV files.');
  writeData('data-all.json', generate(process.argv[2]));
}

module.exports = { generate };
