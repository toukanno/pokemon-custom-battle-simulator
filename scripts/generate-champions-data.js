/**
 * Writes src/champions/data.json: every Pokémon, move, ability and item that
 * can be used in the current regulation, with Japanese names and descriptions
 * (descriptions.js).
 *
 *   node scripts/generate-champions-data.js <directory with PokeAPI's CSV files>
 *
 * The CSV files come from https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv
 * (pokemon, pokemon_species_names, moves, move_names, items, item_names,
 * abilities, ability_names). Run it again after updating @pkmn/sim and @pkmn/mods.
 */
const fs = require('node:fs');
const path = require('node:path');
const { dex, REGULATION, createValidator } = require('../src/champions/dex');
const { recommendSet } = require('../src/champions/recommend');
const { RANKING } = require('../src/champions/usage');
const { ABILITIES, ITEMS, describeMove } = require('./descriptions');

const JAPANESE = new Set(['1', '11']); // Kana, and kanji mixed with kana

// Forms that differ only in looks would fill the list with duplicates.
const LOOKALIKES = new Set(['vivillonfancy', 'vivillonpokeball', 'polteageistantique', 'sinistchamasterpiece', 'mausholdfour']);

const FORM_LABELS = {
  Alola: 'アローラ', Hisui: 'ヒスイ', Galar: 'ガラル',
  'Paldea-Combat': 'パルデア格闘', 'Paldea-Blaze': 'パルデア炎', 'Paldea-Aqua': 'パルデア水',
  Heat: 'ヒート', Wash: 'ウォッシュ', Frost: 'フロスト', Fan: 'スピン', Mow: 'カット',
  Bond: 'きずなへんげ', Eternal: 'えいえん', F: 'メス',
  Small: '小さい', Large: '大きい', Super: '特大',
  Midnight: '真夜中', Dusk: 'たそがれ', 'Low-Key': 'ロー',
  Blue: '青', Yellow: '黄', White: '白', Droopy: 'たれた姿', Stretchy: 'のびた姿',
};

// Names PokeAPI had no Japanese entry for when this was written.
const NAME_FALLBACKS = { leek: 'ながねぎ', roseliberry: 'ロゼルのみ', specialorder: 'とくじょう' };

// PokeAPI names the default form of these Pokémon explicitly.
const SPRITE_NAMES = {
  taurospaldeacombat: 'taurospaldeacombatbreed', taurospaldeablaze: 'taurospaldeablazebreed',
  taurospaldeaaqua: 'taurospaldeaaquabreed', greninjabond: 'greninjabattlebond',
  basculegionf: 'basculegionfemale', meowsticf: 'meowsticfemale', indeedeef: 'indeedeefemale',
  meowsticmmega: 'meowsticmalemega', meowsticfmega: 'meowsticfemalemega',
  squawkabillyblue: 'squawkabillyblueplumage', squawkabillyyellow: 'squawkabillyyellowplumage',
  squawkabillywhite: 'squawkabillywhiteplumage',
};

const toId = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

function parseCsv(text) {
  const rows = [[]];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { rows.at(-1).push(field); field = ''; }
    else if (char === '\n') { rows.at(-1).push(field); field = ''; rows.push([]); }
    else if (char !== '\r') field += char;
  }
  if (field) rows.at(-1).push(field);
  const [header, ...body] = rows.filter((row) => row.length > 1);
  return body.map((row) => Object.fromEntries(header.map((key, index) => [key, row[index]])));
}

// Listed with the most they can reach.
const MOST_POWER = { crushgrip: 120, hardpress: 100, wringout: 120, return: 102 };

/** Japanese names and picture ids from PokeAPI's CSV files. */
function readNames(csvDirectory) {
  const read = (name) => parseCsv(fs.readFileSync(path.join(csvDirectory, `${name}.csv`), 'utf8'));
  const japanese = (table, key, column = 'name') => {
    const names = {};
    for (const row of read(table)) if (JAPANESE.has(row.local_language_id) && row[column]) names[row[key]] = row[column];
    return names;
  };
  const namesByIdentifier = (table, nameTable, key, column) => {
    const names = japanese(nameTable, key, column);
    return Object.fromEntries(read(table).map((row) => [toId(row.identifier), names[row.id]]));
  };
  return {
    species: japanese('pokemon_species_names', 'pokemon_species_id'),
    forms: () => namesByIdentifier('pokemon_forms', 'pokemon_form_names', 'pokemon_form_id', 'form_name'),
    moves: namesByIdentifier('moves', 'move_names', 'move_id'),
    items: namesByIdentifier('items', 'item_names', 'item_id'),
    abilities: namesByIdentifier('abilities', 'ability_names', 'ability_id'),
    sprites: Object.fromEntries(read('pokemon').map((row) => [toId(row.identifier), Number(row.id)])),
    itemSprites: Object.fromEntries(read('items').map((row) => [toId(row.identifier), row.identifier])),
  };
}

const usable = (entry) => entry.exists && !entry.isNonstandard;
const nameOf = (names, id) => {
  const name = names[id] ?? NAME_FALLBACKS[id];
  if (!name) throw new Error(`No Japanese name for ${id}`);
  return name;
};
const noteOf = (notes, id) => {
  if (!notes[id]) throw new Error(`No description for ${id}`);
  return notes[id];
};
const describeSpecies = (species, sprites) => ({
  name: species.name,
  types: species.types.map((type) => type.toLowerCase()),
  stats: ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map((stat) => species.baseStats[stat]),
  sprite: sprites[SPRITE_NAMES[species.id] ?? species.id] ?? species.num,
});
// The simulator doesn't mark the four that came with the add-on of the ninth generation.
const LATE_PARADOX = new Set(['gougingfire', 'ragingbolt', 'ironboulder', 'ironcrown']);
const KIND_OF_TAG = { Mythical: 'mythical', 'Restricted Legendary': 'legendary', 'Sub-Legendary': 'sublegendary', 'Ultra Beast': 'ultrabeast', Paradox: 'paradox' };
/** The generation a Pokémon or its form came with, and what makes it special, if anything. See KINDS in catalog.js. */
function classify(species) {
  const kind = LATE_PARADOX.has(species.id) ? 'paradox' : species.tags.map((tag) => KIND_OF_TAG[tag]).find(Boolean);
  return { gen: species.gen, ...(kind && { kind }) };
}
const moveEntry = (move, ja, note) => ({
  ja,
  type: move.type.toLowerCase(),
  category: move.category.toLowerCase(),
  power: MOST_POWER[move.id] ?? move.basePower,
  accuracy: move.accuracy === true ? null : move.accuracy,
  pp: move.noPPBoosts ? move.pp : (move.pp / 5 + 1) * 4,
  priority: move.priority,
  ...(note && { note }),
});

function generate(csvDirectory) {
  const names = readNames(csvDirectory);
  const data = { regulation: REGULATION, species: {}, megas: {}, moves: {}, abilities: {}, abilityNotes: {}, items: {} };
  const validator = createValidator();
  const allMoves = dex.moves.all().filter((move) => usable(move) && move.id !== 'struggle');

  const addAbility = (name) => {
    const { id } = dex.abilities.get(name);
    data.abilities[id] = nameOf(names.abilities, id);
    data.abilityNotes[id] = noteOf(ABILITIES, id);
    return id;
  };
  for (const species of dex.species.all()) {
    if (!usable(species) || species.tier === 'Illegal' || species.isCosmeticForme || LOOKALIKES.has(species.id)) continue;
    const baseName = nameOf(names.species, species.num);
    const mega = /^(?:.+-)?Mega(?:-([XYZ]))?$/.exec(species.forme);
    if (mega) {
      data.megas[species.id] = {
        ...describeSpecies(species, names.sprites),
        ja: `メガ${baseName}${mega[1] ?? ''}`,
        ability: addAbility(species.abilities[0]),
      };
      continue;
    }
    if (species.battleOnly) continue;
    if (species.forme && !FORM_LABELS[species.forme]) throw new Error(`No label for ${species.name}`);
    const sources = validator.allSources(species);
    data.species[species.id] = {
      num: species.num, ...classify(species),
      ...describeSpecies(species, names.sprites),
      ja: species.forme ? `${baseName}（${FORM_LABELS[species.forme]}）` : baseName,
      // Showdown lists きずなへんげ under ゲッコウガ too, but the form that has it is a separate entry.
      abilities: [...new Set(Object.values(species.abilities))].filter((name) => species.id === 'greninjabond' || name !== 'Battle Bond').map(addAbility),
      moves: allMoves
        .filter((move) => !validator.checkCanLearn(move, species, sources, { species: species.name, moves: [], level: 50 }))
        .map((move) => move.id),
    };
  }

  const learnable = new Set(Object.values(data.species).flatMap((entry) => entry.moves));
  for (const move of allMoves) {
    if (!learnable.has(move.id)) continue;
    data.moves[move.id] = moveEntry(move, nameOf(names.moves, move.id), describeMove(move));
  }

  for (const item of dex.items.all().filter(usable)) {
    const megaStone = item.megaStone && Object.entries(item.megaStone)
      .map(([from, to]) => [dex.species.get(from).id, dex.species.get(to).id])
      .filter(([from, to]) => data.species[from] && data.megas[to]);
    if (megaStone && !megaStone.length) continue;
    data.items[item.id] = {
      ja: nameOf(names.items, item.id),
      sprite: names.itemSprites[item.id] ?? null,
      ...(megaStone ? { mega: Object.fromEntries(megaStone) } : { note: noteOf(ITEMS, item.id) }),
    };
  }

  for (const [id, entry] of Object.entries(data.species)) entry.set = recommendSet(id, data);
  // The stone that most of its users give a species.
  for (const { species, item, share } of RANKING) {
    const stone = Object.keys(data.items).find((id) => data.items[id].mega?.[species] && ['mega', id].includes(item));
    if (stone && share >= 50) data.species[species].stone = stone;
  }
  // A Mega Evolution can turn a physical attacker into a special one, so each stone has its own set.
  for (const [id, { mega }] of Object.entries(data.items)) {
    for (const [from, to] of Object.entries(mega ?? {})) (data.species[from].megaSets ??= {})[id] = recommendSet(from, data, to, id);
  }
  // The Pokémon used most, the first of all at the front.
  data.usage = RANKING.slice(0, 60).map(({ species }) => species);
  return data;
}

/** One entry a line keeps the diff readable when a regulation changes. */
function writeData(name, data) {
  const section = (entries) => `{\n${Object.entries(entries).map(([id, entry]) => `    ${JSON.stringify(id)}: ${JSON.stringify(entry)}`).join(',\n')}\n  }`;
  const body = Object.entries(data)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${typeof value === 'string' || Array.isArray(value) ? JSON.stringify(value) : section(value)}`);
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'champions', name), `{\n${body.join(',\n')}\n}\n`);
  for (const key of ['species', 'megas', 'moves', 'abilities', 'items']) console.log(key, Object.keys(data[key]).length);
}

if (require.main === module) {
  if (!process.argv[2]) throw new Error('Pass the directory that holds the PokeAPI CSV files.');
  writeData('data.json', generate(process.argv[2]));
}

module.exports = { generate, readNames, nameOf, noteOf, classify, describeSpecies, moveEntry, writeData, FORM_LABELS, toId };
