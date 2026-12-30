/**
 * How the regulation is played, as totals over many players: the default sets
 * and the CPU's teams follow it. These are counted facts (order, most common
 * item, how many carry it); no player's own team is copied.
 *
 * Singles of regulation M-D, ranked season M-9, read on 2026-12-29:
 * https://battlenest.jp/usage and https://champs.pokedb.tokyo/pokemon/list?season=9&rule=0
 */

// Species in order of use, its most common item, and the share of its users in
// percent. `mega` stands for the only Mega Stone a species has.
const RANKING = `
primarina assaultvest 62, garchomp garchompitez 32, golisopod mega 99, salamence mega 96, heatran airballoon 64, archaludon choicespecs 25,
meowscarada choicescarf 35, dragonite weaknesspolicy 40, hippowdon sitrusberry 55, latios choicespecs 54, mimikyu lifeorb 77, lucario lucarionitez 70,
corviknight rockyhelmet 85, rillaboom choiceband 43, basculegion choicescarf 47, charizard charizarditey 62, gengar mega 84, latias mega 52,
metagross mega 96, gholdengo choicespecs 35, gyarados mega 41, gliscor toxicorb 97, regieleki choicespecs 40, greninjabond mega 61, cinderace widelens 28,
baxcalibur mega 39, dondozo leftovers 62, aegislash weaknesspolicy 46, rotomwash leftovers 29, rotomheat rockyhelmet 27, blaziken mega 66,
umbreon leftovers 90, tyranitar assaultvest 47, mawile mega 100, ninetalesalola lightclay 90, meganium mega 100, zangoose toxicorb 99, swampert mega 45,
kingambit blackglasses 43, glimmora focussash 68, milotic flameorb 72, sneasler normalgem 39, scizor choiceband 41, staraptor mega 88, clefable mega 84,
goodrahisui assaultvest 71, indeedee choicescarf 32, ceruledge focussash 69, skeledirge leftovers 45, porygonz choicescarf 63, dragapult choiceband 21,
raichu raichunitey 94, lopunny mega 96, volcarona sitrusberry 52, floetteeternal mega 97, grimmsnarl lightclay 72, slowkinggalar assaultvest 58,
venusaur mega 85, snorlax leftovers 56, toxapex leftovers 59, greninja mega 43, hydreigon choicescarf 55, mamoswine focussash 80, pelipper damprock 69,
pawmot focussash 84, starmie mega 95, sylveon leftovers 41, samurotthisui focussash 28, empoleon leftovers 41, registeel leftovers 72,
zoroarkhisui focussash 64, scovillain mega 70, skarmory rockyhelmet 52, annihilape leftovers 40, regice assaultvest 69, ditto choicescarf 61,
delphox mega 96, azumarill assaultvest 47, vanilluxe lightclay 48, blastoise mega 88, excadrill choicescarf 39, regidrago choicescarf 69,
gallade assaultvest 42, terrakion choiceband 59, banette mega 99, sableye lightclay 29, bellibolt leftovers 46, dragalge mega 94, froslass mega 94,
gardevoir mega 72, whimsicott focussash 46, hatterene sitrusberry 34, tatsugiri mega 87, kleavor focussash 58, cobalion leftovers 54,
araquanid sitrusberry 34, espathra focussash 37, taurospaldeablaze choiceband 37, absol absolitez 93, scolipede focussash 30, incineroar sitrusberry 45,
kangaskhan mega 90, victreebel mega 94, grafaiai focussash 31, polteageist whiteherb 71, conkeldurr flameorb 59, sinistcha leftovers 37,
toucannon sitrusberry 33, arboliva assaultvest 51, arcaninehisui focussash 47, armarouge focussash 53, regirock weaknesspolicy 37, emboar mega 91,
chandelure mega 40, kecleon lifeorb 36, heracross mega 87, sceptile mega 77, tinkaton airballoon 49, flygon focussash 28, salazzle focussash 77,
serperior leftovers 24, slowbro mega 72, vivillon leftovers 80, palafin choiceband 62, diggersby focussash 70, politoed ejectbutton 57,
vaporeon leftovers 54, maushold widelens 65, basculegionf choicespecs 30, aggron mega 80, arcanine rockyhelmet 32, overqwil leftovers 52,
orthworm sitrusberry 77, eelektross mega 77, weavile focussash 62, tatsugiridroopy mega 90, houndstone leftovers 24, talonflame rockyhelmet 42,
slowbrogalar quickclaw 78, toxtricity airballoon 27, espeon choicescarf 28, torkoal heatrock 56, sirfetchd leek 84, slurpuff redcard 45,
inteleon scopelens 50, beedrill mega 93, altaria mega 94, infernape focussash 51, scrafty mega 92, virizion lifeorb 18, cofagrigus leftovers 49,
runerigus sitrusberry 38, slowking leftovers 37, grapploct assaultvest 38, regigigas leftovers 37, kommoo focussash 27, tatsugiristretchy mega 91,
cryogonal leftovers 26, sharpedo mega 50, heliolisk focussash 21, flamigo focussash 56, chimecho mega 95, indeedeef psychicseed 34, hawlucha mega 34,
glaceon assaultvest 37, glalie leftovers 54, quaquaval focussash 43, vileplume leftovers 30, reuniclus lifeorb 45, noivern choicespecs 46,
klefki lightclay 70, pyroar mega 96, medicham mega 84, rhyperior assaultvest 34, decidueyehisui scopelens 35, krookodile focussash 30,
jolteon choicespecs 23, mudsdale leftovers 30, toxtricitylowkey airballoon 29, steelix mega 26, lycanrocdusk focussash 84, spiritomb sitrusberry 27,
feraligatr mega 56, typhlosionhisui choicescarf 44, chesnaught mega 78, aerodactyl mega 74, alakazam mega 64, tsareena assaultvest 20,
goodra assaultvest 56, roserade leftovers 20, pidgeot mega 95, abomasnow mega 51, pikachu lightball 60, pinsir mega 93, manectric mega 74,
ninetales heatrock 40, golurk mega 40, forretress rockyhelmet 37, ampharos mega 79, malamar mega 43, zoroark focussash 59, machamp flameorb 23,
houndoom mega 55, persianalola leftovers 33, morpeko focussash 84, seviper choicescarf 44, aurorus lightclay 57, barbaracle mega 88,
clawitzer assaultvest 40, emolga rockyhelmet 54, rotommow choicespecs 33, flareon toxicorb 34, ariados focussash 83, pincurchin terrainextender 45,
torterra whiteherb 33, garganacl leftovers 56, drampa mega 44, hydrapple assaultvest 38, trevenant sitrusberry 81, leafeon lifeorb 39,
alcremie leftovers 57, florges leftovers 43, crabominable mega 80, toxicroak focussash 49, luxray flameorb 29, decidueye assaultvest 39,
audino mega 40, sandaconda focussash 32, typhlosion choicescarf 38, bastiodon leftovers 29, farigiraf sitrusberry 45, avalugg rockyhelmet 45,
grumpig assaultvest 27, rotomfrost choicescarf 27, pangoro focussash 36, liepard focussash 44, taurospaldeaaqua choiceband 21, avalugghisui quickclaw 23,
rotomfan rockyhelmet 23, meowstic lightclay 39, qwilfish rockyhelmet 30, arbok focussash 36, tyrantrum choicescarf 29, stunfisk sitrusberry 29,
wigglytuff sitrusberry 36, camerupt mega 73, falinks mega 82, beartic lifeorb 48, musharna sitrusberry 39, gourgeistsuper leftovers 40,
squawkabilly choicescarf 60, rampardos choicescarf 25, swalot leftovers 35, mrrime focussash 31, dedenne sitrusberry 50, wyrdeer sitrusberry 31,
furfrou rockyhelmet 48, stunfiskgalar leftovers 44, meowsticf mega 87, squawkabillyyellow choicescarf 72, raichualola focussash 40, tauros lifeorb 62,
mrmime focussash 18, appletun sitrusberry 35, perrserker focussash 24, garbodor focussash 15, lycanrocmidnight focussash 75, flapple focussash 28,
samurott sitrusberry 21, mabosstiff redcard 20, lycanroc focussash 65, farfetchd leek 71, passimian choicescarf 18, simipour focussash 33,
thievul sitrusberry 21, rotom choicescarf 24, persian focussash 29, watchog focussash 35, castform focussash 29, gourgeistsmall focussash 24,
simisear focussash 35, gogoat leftovers 17, simisage lifeorb 23, aromatisse sitrusberry 25, oranguru leftovers 26, gourgeistlarge leftovers 29,
gourgeist choicescarf 29, taurospaldeacombat choiceband 27`.trim().split(/,\s*/).map((entry) => {
  const [species, item, share] = entry.split(' ');
  return { species, item, share: Number(share) };
});

// What most users of the species at the top have in common: ability, nature,
// stat points (HP, attack, defence, special attack, special defence, speed),
// moves, and items after each other. A second entry is for a Mega Stone.
const COMMON = {
  primarina: ['torrent', 'modest', '32-0-20-14-0-0', 'moonblast sparklingaria aquajet flipturn', 'assaultvest sitrusberry choicespecs'],
  garchomp: ['roughskin', 'jolly', '2-32-0-0-0-32', 'earthquake outrage stealthrock dragontail', 'focussash sitrusberry rockyhelmet'],
  garchompitez: ['roughskin', 'timid', '2-0-0-32-0-32', 'dracometeor earthpower flamethrower stealthrock'],
  golisopod: ['emergencyexit', 'adamant', '32-32-0-0-2-0', 'suckerpunch firstimpression leechlife swordsdance', 'sitrusberry leftovers'],
  golisopite: ['emergencyexit', 'adamant', '32-32-0-0-2-0', 'suckerpunch leechlife ironhead swordsdance'],
  salamence: ['intimidate', 'jolly', '1-32-1-0-0-32', 'earthquake dragondance doubleedge roost', 'lifeorb leftovers'],
  salamencite: ['intimidate', 'adamant', '1-32-1-0-0-32', 'doubleedge dragondance earthquake roost'],
  heatran: ['flashfire', 'modest', '32-0-0-32-0-2', 'magmastorm earthpower flashcannon stealthrock', 'airballoon leftovers'],
  archaludon: ['stamina', 'modest', '2-0-0-32-0-32', 'dracometeor flashcannon thunderbolt stealthrock', 'sitrusberry leftovers redcard'],
  meowscarada: ['protean', 'jolly', '2-32-0-0-0-32', 'flowertrick tripleaxel uturn knockoff', 'choicescarf choiceband focussash lifeorb'],
  dragonite: ['multiscale', 'adamant', '2-32-0-0-0-32', 'extremespeed earthquake firepunch dragondance', 'weaknesspolicy choiceband rockyhelmet'],
  dragoninite: ['multiscale', 'modest', '32-0-0-32-0-2', 'dracometeor flamethrower hurricane roost'],
  hippowdon: ['sandstream', 'impish', '32-0-32-0-2-0', 'earthquake yawn stealthrock slackoff', 'sitrusberry leftovers rockyhelmet'],
  latios: ['levitate', 'timid', '2-0-0-32-0-32', 'lusterpurge dracometeor mysticalfire thunderbolt', 'choicespecs choicescarf lifeorb'],
  mimikyu: ['disguise', 'adamant', '1-32-1-0-0-32', 'playrough shadowsneak swordsdance shadowclaw', 'lifeorb focussash'],
  lucario: ['innerfocus', 'jolly', '2-32-0-0-0-32', 'closecombat meteormash bulletpunch swordsdance', 'focussash lifeorb'],
  lucarionite: ['innerfocus', 'jolly', '2-32-0-0-0-32', 'closecombat meteormash bulletpunch swordsdance'],
  lucarionitez: ['innerfocus', 'timid', '2-0-0-32-0-32', 'aurasphere darkpulse flashcannon nastyplot'],
  corviknight: ['mirrorarmor', 'impish', '32-0-32-0-2-0', 'bodypress irondefense roost uturn', 'rockyhelmet leftovers'],
  rillaboom: ['grassysurge', 'adamant', '32-32-0-0-0-2', 'grassyglide highhorsepower uturn drumbeating', 'choiceband assaultvest lifeorb'],
  basculegion: ['adaptability', 'adamant', '2-32-0-0-0-32', 'lastrespects wavecrash aquajet flipturn', 'choicescarf focussash choiceband'],
  charizard: ['blaze', 'timid', '2-0-0-32-0-32', 'flamethrower airslash solarbeam roost', 'focussash lifeorb'],
  charizarditex: ['blaze', 'adamant', '2-32-0-0-0-32', 'flareblitz dragonclaw dragondance roost'],
  charizarditey: ['blaze', 'modest', '2-0-0-32-0-32', 'flamethrower solarbeam airslash roost'],
  gengar: ['cursedbody', 'timid', '2-0-0-32-0-32', 'sludgewave shadowball willowisp destinybond', 'focussash lifeorb'],
  gengarite: ['cursedbody', 'timid', '2-0-0-32-0-32', 'sludgewave shadowball hex willowisp'],
  latias: ['levitate', 'timid', '2-0-0-32-0-32', 'mistball mysticalfire calmmind recover', 'leftovers sitrusberry'],
  latiasite: ['levitate', 'timid', '2-0-0-32-0-32', 'mistball mysticalfire calmmind recover'],
  metagross: ['clearbody', 'adamant', '2-32-0-0-0-32', 'bulletpunch psychicfangs icepunch earthquake', 'assaultvest choiceband lifeorb'],
  metagrossite: ['clearbody', 'adamant', '2-32-0-0-0-32', 'bulletpunch psychicfangs icepunch earthquake'],
  gholdengo: ['goodasgold', 'modest', '2-0-0-32-0-32', 'shadowball makeitrain thunderbolt trick', 'choicespecs choicescarf'],
  gyarados: ['intimidate', 'adamant', '1-32-1-0-0-32', 'waterfall powerwhip earthquake dragondance', 'rockyhelmet lifeorb leftovers'],
  gyaradosite: ['intimidate', 'adamant', '1-32-1-0-0-32', 'waterfall powerwhip earthquake dragondance'],
  gliscor: ['poisonheal', 'impish', '29-0-15-0-22-0', 'earthquake protect toxic substitute', 'toxicorb'],
  regieleki: ['transistor', 'modest', '2-0-0-32-0-32', 'voltswitch thunderbolt extremespeed explosion', 'choicespecs focussash lifeorb'],
  greninjabond: ['battlebond', 'timid', '2-0-0-32-0-32', 'darkpulse icebeam sludgewave surf', 'focussash choicespecs lifeorb'],
  greninjite: ['battlebond', 'timid', '2-0-0-32-0-32', 'darkpulse icebeam sludgewave surf'],
  cinderace: ['libero', 'jolly', '2-32-0-0-0-32', 'pyroball highjumpkick gunkshot suckerpunch', 'widelens choiceband lifeorb'],
  baxcalibur: ['thermalexchange', 'adamant', '1-32-1-0-0-32', 'iceshard earthquake glaiverush iciclecrash', 'focussash choiceband lifeorb'],
  baxcalibrite: ['thermalexchange', 'adamant', '1-32-1-0-0-32', 'iceshard earthquake glaiverush iciclecrash'],
  dondozo: ['unaware', 'impish', '32-0-32-0-2-0', 'rest curse wavecrash avalanche', 'leftovers rockyhelmet chestoberry'],
  aegislash: ['stancechange', 'adamant', '32-32-1-0-1-0', 'shadowsneak poltergeist kingsshield sacredsword', 'weaknesspolicy leftovers'],
  rotomwash: ['levitate', 'bold', '32-0-32-0-2-0', 'hydropump voltswitch willowisp thunderbolt', 'leftovers sitrusberry'],
  rotomheat: ['levitate', 'bold', '32-0-32-0-2-0', 'overheat voltswitch willowisp painsplit', 'rockyhelmet leftovers sitrusberry'],
  blaziken: ['speedboost', 'adamant', '2-32-0-0-0-32', 'flareblitz closecombat thunderpunch protect', 'lifeorb focussash'],
  blazikenite: ['speedboost', 'adamant', '2-32-0-0-0-32', 'flareblitz closecombat thunderpunch protect'],
  umbreon: ['innerfocus', 'bold', '32-0-32-0-2-0', 'foulplay protect wish yawn', 'leftovers'],
  tyranitar: ['sandstream', 'adamant', '32-32-0-0-2-0', 'knockoff earthquake icepunch stoneedge', 'assaultvest choiceband'],
  tyranitarite: ['sandstream', 'adamant', '2-32-0-0-0-32', 'stoneedge knockoff earthquake dragondance'],
  mawile: ['intimidate', 'adamant', '32-32-0-0-2-0', 'playrough suckerpunch firefang swordsdance', 'sitrusberry leftovers'],
  mawilite: ['intimidate', 'adamant', '32-32-0-0-2-0', 'playrough suckerpunch firefang swordsdance'],
  ninetalesalola: ['snowwarning', 'timid', '2-0-0-32-0-32', 'auroraveil encore freezedry blizzard', 'lightclay focussash'],
  meganium: ['overgrow', 'modest', '32-0-0-32-0-2', 'gigadrain dazzlinggleam earthpower synthesis', 'leftovers sitrusberry'],
  meganiumite: ['overgrow', 'modest', '32-0-0-32-0-2', 'weatherball solarbeam dazzlinggleam earthpower'],
  zangoose: ['toxicboost', 'adamant', '2-32-0-0-0-32', 'facade fakeout quickattack firepunch', 'toxicorb'],
  kingambit: ['supremeoverlord', 'adamant', '32-32-0-0-0-2', 'suckerpunch kowtowcleave ironhead swordsdance', 'blackglasses leftovers focussash'],
  milotic: ['marvelscale', 'bold', '32-0-32-0-2-0', 'scald recover mirrorcoat icebeam', 'flameorb'],
  sneasler: ['unburden', 'adamant', '2-32-0-0-0-32', 'closecombat direclaw fakeout throatchop', 'normalgem focussash'],
  scizor: ['technician', 'adamant', '32-32-2-0-0-0', 'bulletpunch uturn closecombat knockoff', 'choiceband rockyhelmet assaultvest'],
  scizorite: ['technician', 'adamant', '32-32-2-0-0-0', 'bulletpunch uturn closecombat swordsdance'],
};

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

/** The common set of a species, or of the Mega Evolution that a stone gives it. */
function commonSet(key) {
  if (!Object.hasOwn(COMMON, key)) return null;
  const [ability, nature, points, moves, items = ''] = COMMON[key];
  const spread = points.split('-').map(Number);
  return {
    ability, nature,
    points: Object.fromEntries(STATS.map((stat, i) => [stat, spread[i]]).filter(([, value]) => value > 0)),
    moves: moves.split(' '),
    items: items.split(' ').filter(Boolean),
  };
}

module.exports = { RANKING, commonSet };
