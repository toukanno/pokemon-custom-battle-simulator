/**
 * What is used most when every Pokémon may be: the order of the list in that
 * mode, and default sets for Pokémon that aren't in the regulation. Counted
 * facts, as in usage.js; no player's own team is copied. Read on 2026-12-29.
 *
 * - SCARLET_VIOLET: ranked singles of ポケモンSV, May 2026, as Pokémon HOME
 *   counts it: https://www.pikalytics.com/ai/pokedex/homebss
 * - SCARLET_VIOLET_2023: the same from November 2023, when no legendary was
 *   allowed: https://gamepedia.jp/pokemon-sv/archives/16718
 * - NATIONAL_DEX: Pokémon Showdown's format with every Pokémon, December 2026:
 *   https://www.pikalytics.com/ai/pokedex/gen9nationaldex
 */

const { RANKING } = require('./usage');

const list = (text) => text.trim().split(/\s+/);

const SCARLET_VIOLET = list(`
tinglu koraidon chienpao calyrexshadow miraidon landorustherian urshifurapidstrike fluttermane glimmora hooh dondozo zaciancrowned
ursalunabloodmoon kyogre lunala garganacl gliscor dragonite mimikyu grimmsnarl clodsire calyrexice archaludon irontreads ogerponcornerstone
ogerponhearthflame ogerponwellspring ogerpon chiyu sneasler eternatus kingambit ursaluna scizor alomomola terapagos mukalola lugia ditto primarina
necrozmaduskmane weezinggalar breloom wochien tyranitar incineroar skeledirge rayquaza zamazentacrowned smeargle rillaboom whimsicott gholdengo
porygon2
`);

const SCARLET_VIOLET_2023 = list(`
tinglu chienpao urshifurapidstrike fluttermane dragonite landorustherian gliscor dondozo glimmora sneasler ditto mimikyu ogerpon ursalunabloodmoon
irontreads grimmsnarl garganacl rillaboom clodsire weezinggalar ursaluna alomomola chiyu scizor chansey mukalola skeledirge tyranitar urshifu
hippowdon ironvaliant gholdengo meowscarada ironbundle ceruledge toxapex azumarill corviknight kingambit roaringmoon walkingwake ninetalesalola
ironhands arboliva dragapult heatran goodrahisui ironmoth hatterene brutebonnet breloom baxcalibur garchomp overqwil gothitelle espeon screamtail
umbreon gengar lucario basculegion blissey greattusk rotomheat annihilape zapdos gyarados indeedee mewtwo sandaconda pelipper volcarona cloyster
cresselia sylveon salazzle snorlax arcanine donphan zoroarkhisui clefable espathra mamoswine sinistcha kleavor grafaiai hydreigon salamence armarouge
gardevoir ironthorns rotomwash chandelure pawmot gastrodon slowkinggalar regieleki hawlucha fezandipiti avalugg okidogi greninja amoonguss magnezone tinkaton
`);

const NATIONAL_DEX = list(`
alomomola zamazenta gholdengo terapagos kingambit landorustherian gliscor greattusk zapdos ragingbolt dragonite garchomp ogerponwellspring irontreads
scizor kyurem tapulele corviknight ironvaliant diancie toxapex tornadustherian urshifurapidstrike hatterene ferrothorn slowkinggalar volcarona melmetal
charizard heatran tyranitar tinglu ursaluna samurotthisui tapukoko clefable ceruledge pecharunt moltres keldeo venusaur gengar cinderace lopunny latios
cresselia blaziken pelipper
`);

// [ability, nature, points, moves, items, Tera type], from the same count as SCARLET_VIOLET.
const SETS = {
  tinglu: ['vesselofruin', 'impish', '32-2-32-0-0-0', 'earthquake ruination whirlwind stealthrock', 'sitrusberry leftovers', 'fairy'],
  koraidon: ['orichalcumpulse', 'adamant', '2-32-0-0-0-32', 'flareblitz outrage uturn closecombat', 'choicescarf assaultvest choiceband', 'fire'],
  chienpao: ['swordofruin', 'adamant', '2-32-0-0-0-32', 'iciclecrash suckerpunch iceshard swordsdance', 'focussash lifeorb blackglasses', 'electric'],
  calyrexshadow: ['asonespectrier', 'timid', '2-0-0-32-0-32', 'astralbarrage grassknot nastyplot psychic', 'focussash lifeorb', 'fairy'],
  miraidon: ['hadronengine', 'modest', '2-0-0-32-0-32', 'electrodrift dracometeor voltswitch dazzlinggleam', 'choicescarf assaultvest choicespecs', 'fairy'],
  landorustherian: ['intimidate', 'impish', '32-0-32-0-2-0', 'earthquake uturn stealthrock taunt', 'rockyhelmet sitrusberry leftovers', 'water'],
  urshifurapidstrike: ['unseenfist', 'adamant', '2-32-0-0-0-32', 'surgingstrikes aquajet closecombat uturn', 'choiceband focussash choicescarf', 'water'],
  fluttermane: ['protosynthesis', 'timid', '2-0-0-32-0-32', 'moonblast thunderwave shadowball powergem', 'focussash boosterenergy lifeorb', 'fairy'],
  hooh: ['regenerator', 'adamant', '32-32-0-0-2-0', 'sacredfire earthquake bravebird recover', 'heavydutyboots leftovers', 'fairy'],
  zaciancrowned: ['intrepidsword', 'jolly', '2-32-0-0-0-32', 'behemothblade playrough trailblaze swordsdance', 'rustedsword', 'ground'],
  ursalunabloodmoon: ['mindseye', 'modest', '32-0-0-32-2-0', 'bloodmoon hypervoice vacuumwave earthpower', 'silkscarf assaultvest leftovers', 'normal'],
  kyogre: ['drizzle', 'modest', '32-0-0-32-2-0', 'thunder surf icebeam waterspout', 'assaultvest choicescarf choicespecs', 'fairy'],
  lunala: ['shadowshield', 'modest', '32-0-0-32-2-0', 'moongeistbeam moonblast moonlight calmmind', 'rockyhelmet leftovers', 'fairy'],
  clodsire: ['waterabsorb', 'careful', '32-0-2-0-32-0', 'recover earthquake toxic toxicspikes', 'blacksludge sitrusberry leftovers', 'dark'],
  calyrexice: ['asoneglastrier', 'adamant', '32-32-0-0-2-0', 'glaciallance trickroom highhorsepower leechseed', 'leftovers choiceband', 'fire'],
  irontreads: ['quarkdrive', 'jolly', '2-32-0-0-0-32', 'knockoff earthquake ironhead rapidspin', 'boosterenergy assaultvest choiceband', 'ground'],
  ogerpon: ['defiant', 'adamant', '2-32-0-0-0-32', 'ivycudgel hornleech swordsdance knockoff', 'focussash lifeorb leftovers', 'grass'],
  ogerponwellspring: ['waterabsorb', 'adamant', '2-32-0-0-0-32', 'ivycudgel hornleech swordsdance playrough', 'wellspringmask', 'water'],
  ogerponhearthflame: ['moldbreaker', 'adamant', '2-32-0-0-0-32', 'ivycudgel hornleech swordsdance playrough', 'hearthflamemask', 'fire'],
  ogerponcornerstone: ['sturdy', 'adamant', '2-32-0-0-0-32', 'ivycudgel hornleech swordsdance playrough', 'cornerstonemask', 'rock'],
  chiyu: ['beadsofruin', 'modest', '2-0-0-32-0-32', 'darkpulse overheat flamethrower psychic', 'choicespecs choicescarf assaultvest', 'fire'],
  eternatus: ['pressure', 'calm', '32-0-2-0-32-0', 'dynamaxcannon recover flamethrower sludgebomb', 'leftovers blacksludge', 'fairy'],
  ursaluna: ['guts', 'adamant', '32-32-0-0-2-0', 'facade earthquake protect crunch', 'flameorb', 'normal'],
  alomomola: ['regenerator', 'relaxed', '32-0-32-0-2-0', 'flipturn wish protect aquajet', 'rockyhelmet leftovers', 'fairy'],
  terapagos: ['terashift', 'modest', '32-0-0-32-2-0', 'terastarstorm calmmind protect earthpower', 'leftovers choicespecs', 'stellar'],
  mukalola: ['poisontouch', 'careful', '32-0-2-0-32-0', 'knockoff protect poisonjab shadowsneak', 'blacksludge leftovers', 'poison'],
  lugia: ['multiscale', 'bold', '32-0-32-0-2-0', 'recover whirlwind calmmind psychicnoise', 'leftovers rockyhelmet', 'poison'],
  necrozmaduskmane: ['prismarmor', 'adamant', '32-32-0-0-2-0', 'photongeyser sunsteelstrike swordsdance earthquake', 'covertcloak weaknesspolicy lumberry', 'normal'],
  weezinggalar: ['neutralizinggas', 'bold', '32-0-32-0-2-0', 'toxic strangesteam toxicspikes protect', 'blacksludge leftovers', 'water'],
  breloom: ['technician', 'adamant', '2-32-0-0-0-32', 'spore bulletseed machpunch swordsdance', 'focussash lifeorb', 'normal'],
  wochien: ['tabletsofruin', 'calm', '32-0-2-0-32-0', 'leechseed protect substitute foulplay', 'leftovers', 'poison'],
  rayquaza: ['airlock', 'adamant', '2-32-0-0-0-32', 'extremespeed dragonascent earthquake swordsdance', 'silkscarf focussash lifeorb', 'normal'],
  zamazentacrowned: ['dauntlessshield', 'impish', '32-0-32-0-2-0', 'bodypress irondefense crunch behemothbash', 'rustedshield', 'fighting'],
  zamazenta: ['dauntlessshield', 'impish', '32-0-32-0-2-0', 'bodypress irondefense crunch heavyslam', 'leftovers', 'fighting'],
  smeargle: ['owntempo', 'jolly', '32-0-2-0-0-32', 'spore stickyweb taunt nuzzle', 'focussash mentalherb', 'fairy'],
  // Not in the counts, but it needs more thought than others: one HP, and out at the first thing that gets through.
  shedinja: ['wonderguard', 'adamant', '0-32-0-0-2-32', 'poltergeist shadowsneak xscissor willowisp', 'heavydutyboots airballoon safetygoggles', 'electric'],
  porygon2: ['trace', 'bold', '32-0-32-0-2-0', 'recover foulplay triattack icebeam', 'eviolite', 'fairy'],
};

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

function countedSet(speciesId) {
  if (!Object.hasOwn(SETS, speciesId)) return null;
  const [ability, nature, points, moves, items, tera] = SETS[speciesId];
  const spread = points.split('-').map(Number);
  return {
    ability, nature,
    points: Object.fromEntries(STATS.map((stat, i) => [stat, spread[i]]).filter(([, value]) => value > 0)),
    moves: moves.split(' '), items: items.split(' '), tera,
  };
}

/** Every Pokémon that one of the counts names, the most used first: each stands where its best place puts it. */
function rankAll() {
  const best = new Map();
  // The older count and the one with other rules weigh less.
  for (const [ids, behind] of [[SCARLET_VIOLET, 0], [RANKING.map(({ species }) => species), 0.5], [NATIONAL_DEX, 20], [SCARLET_VIOLET_2023, 30]]) {
    ids.forEach((id, index) => best.set(id, Math.min(best.get(id) ?? Infinity, index + behind)));
  }
  return [...best].sort(([, a], [, b]) => a - b).map(([id]) => id);
}

module.exports = { countedSet, rankAll };
