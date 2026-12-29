/**
 * How the regulation is played in doubles, as totals over many players, like
 * usage.js for singles. These are counted facts; no player's own team is copied.
 *
 * Ranked season M-9 of regulation M-D, read on 2026-12-29. The order is that of
 * https://champs.pokedb.tokyo/pokemon/list?season=9&rule=1 (2026-12-28), the sets
 * are those of https://www.pokemon-zone.com/champions/ranked-seasons/doubles/
 */

const RANKING = `
rillaboom sneasler heatran whimsicott primarina regidrago incineroar basculegion garchomp regieleki raichu charizard indeedeef farigiraf froslass
kingambit staraptor salamence pelipper archaludon golisopod gholdengo tyranitar ninetalesalola metagross sinistcha sylveon dondozo armarouge
floetteeternal milotic tatsugiri excadrill latias grimmsnarl gardevoir latios gengar glimmora dragapult sableye regice venusaur talonflame swampert
camerupt terrakion torkoal volcarona annihilape dragonite indeedee delphox zangoose politoed flamigo basculegionf registeel meowscarada
tatsugiridroopy blaziken tsareena meganium aerodactyl greninjabond regigigas maushold lucario kangaskhan scizor mawile scrafty baxcalibur mimikyu
scovillain zoroarkhisui arcaninehisui gallade gliscor typhlosionhisui blastoise ceruledge regirock hatterene porygonz cobalion clefable mamoswine
absol starmie sceptile gyarados rotomwash weavile corviknight malamar chandelure kommoo tinkaton snorlax hydreigon toxapex oranguru conkeldurr
tatsugiristretchy araquanid lopunny kleavor aegislash overqwil azumarill pawmot alakazam grafaiai cinderace empoleon espathra vivillon golurk
rotomheat virizion goodrahisui inteleon greninja drampa spiritomb altaria audino grapploct klefki hawlucha rhyperior houndstone jolteon bellibolt
slowkinggalar umbreon medicham samurotthisui arcanine abomasnow palafin meowstic skarmory mudsdale flygon eelektross krookodile steelix pincurchin
skeledirge sirfetchd ditto glaceon alcremie ninetales infernape serperior aggron pyroar hippowdon heracross beedrill manectric vanilluxe ampharos
dragalge wyrdeer grumpig glalie slowbro banette lycanrocdusk feraligatr kecleon liepard runerigus slowbrogalar cofagrigus toxtricity crabominable
chesnaught clawitzer aurorus taurospaldeablaze decidueyehisui machamp salazzle heliolisk houndoom mrmime noivern mrrime aromatisse vaporeon scolipede
cryogonal emolga emboar toxtricitylowkey hydrapple torterra espeon reuniclus meowsticf chimecho arboliva toxicroak perrserker taurospaldeaaqua pikachu
quaquaval slowking orthworm trevenant raichualola typhlosion victreebel beartic florges vileplume leafeon luxray rampardos morpeko persianalola
avalugghisui wigglytuff slurpuff pidgeot rotomfrost pinsir gourgeistsuper goodra sharpedo roserade flareon garganacl zoroark musharna lycanroc pangoro
polteageist toucannon tyrantrum diggersby decidueye falinks seviper gourgeistsmall arbok sandaconda barbaracle ariados flapple rotommow dedenne
avalugg squawkabilly farfetchd bastiodon squawkabillyyellow gogoat stunfisk appletun thievul passimian gourgeist forretress qwilfish furfrou rotomfan
gourgeistlarge mabosstiff swalot lycanrocmidnight persian watchog garbodor tauros castform rotom simipour simisear stunfiskgalar taurospaldeacombat
samurott simisage`.trim().split(/\s+/);

// What most users have in common: ability, nature, stat points (HP, attack,
// defence, special attack, special defence, speed), moves, and items after each
// other. An entry named after a Mega Stone is for the holder of that stone.
// Where a star stands, moves and items are those of tournament teams
// (https://www.pikalytics.com/pokedex/championstournaments), which come without
// nature and points: those are this simulator's own guess.
const COMMON = `
rillaboom: grassysurge adamant 32-32-0-0-0-2 | grassyglide fakeout woodhammer highhorsepower | assaultvest miracleseed lifeorb
sneasler: unburden adamant 2-32-0-0-0-32 | closecombat direclaw protect fakeout | whiteherb grassyseed psychicseed
heatran: flashfire modest 32-0-0-32-0-2 | earthpower protect heatwave flashcannon | shucaberry lifeorb
heatranite: flashfire modest 32-0-0-32-0-2 | earthpower protect heatwave flashcannon
whimsicott: prankster timid 2-0-0-32-0-32 | tailwind moonblast encore protect | focussash fairyfeather occaberry
primarina: liquidvoice modest 32-0-2-32-0-0 | hypervoice moonblast protect calmmind | leftovers lifeorb sitrusberry
regidrago: dragonsmaw timid 2-0-0-32-0-32 | dragonenergy earthpower dracometeor protect | dragonfang lifeorb
incineroar: intimidate careful 32-0-14-0-20-0 | fakeout flareblitz partingshot darkestlariat | sitrusberry chopleberry
regieleki: transistor timid 2-0-0-32-0-32 | electroweb voltswitch protect thunderbolt | focussash magnet
basculegion: adaptability jolly 2-32-0-0-0-32 | lastrespects aquajet wavecrash flipturn | choicescarf choiceband focussash
garchomp: roughskin jolly 2-32-0-0-0-32 | protect dragonclaw rockslide stompingtantrum | lifeorb choicescarf
garchompitez: roughskin modest 2-0-0-32-0-32 | protect earthpower powergem dracometeor
raichu: lightningrod timid 2-0-0-32-0-32 | fakeout protect zapcannon focusblast | focussash
raichunitey: lightningrod timid 2-0-0-32-0-32 | fakeout protect zapcannon focusblast
froslass: cursedbody timid 2-0-0-32-0-32 | blizzard shadowball protect auroraveil | focussash
froslassite: cursedbody timid 2-0-0-32-0-32 | blizzard shadowball protect auroraveil
charizard: blaze modest 2-0-0-32-0-32 | heatwave protect weatherball solarbeam | focussash lifeorb
charizarditey: blaze modest 2-0-0-32-0-32 | heatwave protect weatherball solarbeam
indeedeef: psychicsurge bold 32-0-32-0-2-0 | followme helpinghand psychic trickroom | rockyhelmet sitrusberry psychicseed
farigiraf: armortail bold 29-0-14-0-23-0 | trickroom helpinghand psychic protect | sitrusberry colburberry leftovers
kingambit: defiant adamant 32-32-0-0-2-0 | suckerpunch kowtowcleave ironhead protect | lifeorb chopleberry
staraptor: intimidate jolly 2-32-0-0-0-32 | closecombat bravebird protect roost | choicescarf
staraptite: intimidate jolly 2-32-0-0-0-32 | closecombat bravebird protect roost
salamence: intimidate timid 2-0-0-32-0-32 | protect hypervoice tailwind dracometeor | lifeorb focussash
salamencite: intimidate timid 2-0-0-32-0-32 | protect hypervoice tailwind dracometeor
pelipper: drizzle modest 2-0-0-32-0-32 | hurricane weatherball tailwind wideguard | focussash damprock sitrusberry
archaludon: stamina modest 2-0-0-32-0-32 | electroshot flashcannon dragonpulse snarl | assaultvest leftovers
gholdengo: goodasgold modest 2-0-0-32-0-32 | makeitrain shadowball protect nastyplot | lifeorb metalcoat
golisopod: emergencyexit adamant 32-32-0-0-2-0 | leechlife ironhead suckerpunch protect | lifeorb
golisopite: emergencyexit adamant 32-32-0-0-2-0 | leechlife ironhead suckerpunch protect
tyranitar: sandstream adamant 18-16-0-0-0-32 | rockslide knockoff lowkick icepunch | assaultvest weaknesspolicy
tyranitarite: sandstream adamant 18-16-0-0-0-32 | rockslide knockoff protect dragondance
ninetalesalola: snowwarning timid 2-0-0-32-0-32 | blizzard auroraveil protect encore | lightclay focussash nevermeltice
metagross: clearbody adamant 2-32-0-0-0-32 | psychicfangs stompingtantrum ironhead bulletpunch | assaultvest weaknesspolicy
metagrossite: clearbody adamant 2-32-0-0-0-32 | psychicfangs protect stompingtantrum ironhead
sinistcha: hospitality bold 32-0-14-0-20-0 | matchagotcha ragepowder protect trickroom | sitrusberry rockyhelmet leftovers
sylveon: pixilate modest 32-0-2-32-0-0 | hypervoice detect hyperbeam quickattack | fairyfeather lifeorb
dondozo: unaware adamant 2-32-0-0-0-32 | orderup protect wavecrash earthquake | leftovers lifeorb
floetteeternal: flowerveil modest 2-0-0-32-0-32 | protect dazzlinggleam calmmind moonblast | choicescarf
floettite: flowerveil modest 2-0-0-32-0-32 | protect dazzlinggleam calmmind moonblast
armarouge: weakarmor modest 2-0-0-32-0-32 | expandingforce protect armorcannon heatwave | weaknesspolicy lifeorb focussash
milotic: competitive calm 32-0-17-8-5-4 | scald protect icebeam icywind | leftovers sitrusberry rindoberry
tatsugiri: commander modest 2-0-0-32-0-32 | protect muddywater dracometeor icywind | focussash
tatsugirinite: commander modest 2-0-0-32-0-32 | protect muddywater dracometeor icywind
excadrill: sandrush adamant 2-32-0-0-0-32 | ironhead protect highhorsepower rockslide | focussash lifeorb
excadrite: sandrush adamant 2-32-0-0-0-32 | ironhead protect highhorsepower rockslide
latias: levitate timid 2-0-0-32-0-32 | mistball tailwind protect dracometeor | habanberry sitrusberry
latiasite: levitate timid 2-0-0-32-0-32 | mistball tailwind protect dracometeor
grimmsnarl: prankster careful 32-0-19-0-15-0 | partingshot lightscreen reflect spiritbreak | lightclay sitrusberry roseliberry
latios: levitate timid 2-0-0-32-0-32 | lusterpurge dracometeor protect tailwind | lifeorb
latiosite: levitate timid 2-0-0-32-0-32 | lusterpurge dracometeor protect tailwind
gardevoir: trace modest 2-0-0-32-0-32 | hypervoice protect expandingforce thunderbolt | focussash
gardevoirite: trace modest 2-0-0-32-0-32 | hypervoice protect expandingforce thunderbolt
gengar: cursedbody timid 2-0-0-32-0-32 | shadowball protect sludgebomb perishsong | focussash
gengarite: cursedbody timid 2-0-0-32-0-32 | shadowball protect sludgebomb perishsong
glimmora: toxicdebris modest 2-0-0-32-0-32 | powergem earthpower sludgebomb spikyshield | focussash
glimmoranite: toxicdebris modest 2-0-0-32-0-32 | powergem earthpower sludgebomb spikyshield
dragapult: clearbody jolly 2-32-0-0-0-32 | dragondarts phantomforce uturn shadowball | choiceband lifeorb
blaziken: speedboost adamant 2-32-0-0-0-32 | closecombat flareblitz detect rockslide | focussash lifeorb
blazikenite: speedboost adamant 2-32-0-0-0-32 | closecombat flareblitz detect rockslide
tsareena: queenlymajesty adamant 2-32-0-0-0-32 | tripleaxel powerwhip protect highjumpkick | widelens
meganium: leafguard modest 32-0-0-32-0-2 | solarbeam weatherball dazzlinggleam protect | leftovers lifeorb
meganiumite: leafguard modest 32-0-0-32-0-2 | solarbeam weatherball dazzlinggleam protect
aerodactyl: unnerve jolly 2-32-0-0-0-32 | rockslide tailwind dualwingbeat wideguard | focussash kingsrock
aerodactylite: unnerve jolly 2-32-0-0-0-32 | rockslide tailwind dualwingbeat wideguard
greninjabond: battlebond timid 2-0-0-32-0-32 | darkpulse icebeam protect watershuriken | focussash lifeorb
greninjite: battlebond timid 2-0-0-32-0-32 | darkpulse icebeam protect watershuriken
regigigas: slowstart adamant 32-32-0-0-0-2 | drainpunch crushgrip protect knockoff | leftovers lifeorb
maushold: friendguard jolly 2-32-0-0-0-32 | followme protect populationbomb superfang | widelens chopleberry focussash
lucario: innerfocus modest 2-0-0-32-0-32 | aurasphere flashcannon detect darkpulse | focussash
lucarionitez: innerfocus modest 2-0-0-32-0-32 | aurasphere flashcannon detect darkpulse
kangaskhan: scrappy adamant 32-32-0-0-2-0 | fakeout doubleedge suckerpunch hammerarm | silkscarf lifeorb
kangaskhanite: scrappy adamant 32-32-0-0-2-0 | fakeout doubleedge suckerpunch hammerarm
scizor: technician adamant 32-32-0-0-2-0 | bulletpunch bugbite protect closecombat | lifeorb
scizorite: technician adamant 32-32-0-0-2-0 | bulletpunch bugbite protect closecombat
mawile: intimidate brave 32-32-0-0-2-0 | playrough suckerpunch protect ironhead | lifeorb
mawilite: intimidate brave 32-32-0-0-2-0 | playrough suckerpunch protect ironhead
scrafty: intimidate adamant 3-32-0-0-0-31 | knockoff fakeout closecombat poisonjab | assaultvest chopleberry
scraftinite: intimidate adamant 3-32-0-0-0-31 | knockoff fakeout closecombat poisonjab
baxcalibur: thermalexchange adamant 2-32-0-0-0-32 | glaiverush iceshard protect highhorsepower | lifeorb
baxcalibrite: thermalexchange adamant 2-32-0-0-0-32 | glaiverush iceshard protect highhorsepower
mimikyu: disguise adamant 2-32-0-0-0-32 | playrough shadowsneak trickroom swordsdance | lifeorb mentalherb sitrusberry
scovillain: moody calm 32-0-19-0-15-0 | ragepowder protect overheat gigadrain | leftovers lifeorb
scovillainite: moody calm 32-0-19-0-15-0 | ragepowder protect overheat gigadrain
arcaninehisui: rockhead jolly 2-32-0-0-0-32 | flareblitz headsmash extremespeed protect | focussash
zoroarkhisui: illusion timid 2-0-0-32-0-32 | bittermalice hypervoice icywind shadowball | focussash choicespecs choicescarf
gliscor: poisonheal adamant 2-32-0-0-0-32 | protect highhorsepower tailwind dualwingbeat | toxicorb
gallade: sharpness adamant 2-32-0-0-0-32 | sacredsword psychocut leafblade wideguard | focussash lifeorb
galladite: sharpness adamant 2-32-0-0-0-32 | sacredsword psychocut leafblade wideguard
typhlosionhisui: frisk modest 2-0-0-32-0-32 | eruption shadowball heatwave focusblast | choicescarf choicespecs charcoal
swampert: torrent adamant 2-32-0-0-0-32 * | protect wavecrash icepunch highhorsepower | assaultvest
swampertite: torrent adamant 2-32-0-0-0-32 * | protect wavecrash icepunch highhorsepower
terrakion: justified jolly 2-32-0-0-0-32 * | rockslide protect closecombat highhorsepower | lifeorb focussash
delphox: blaze timid 2-0-0-32-0-32 * | protect heatwave nastyplot psychic | lifeorb
delphoxite: blaze timid 2-0-0-32-0-32 * | protect heatwave nastyplot psychic
venusaur: chlorophyll modest 2-0-0-32-0-32 * | sludgebomb protect sleeppowder leafstorm | focussash lifeorb widelens
talonflame: galewings jolly 2-32-0-0-0-32 * | tailwind flareblitz protect dualwingbeat | sharpbeak focussash expertbelt
torkoal: drought quiet 32-0-2-32-0-0 * | eruption weatherball earthpower protect | charcoal lifeorb
volcarona: flamebody bold 32-0-32-0-2-0 * | protect strugglebug quiverdance heatwave | leftovers sitrusberry grassyseed
dragonite: innerfocus adamant 32-32-0-0-0-2 * | extremespeed dragonclaw stompingtantrum lowkick | choiceband lifeorb
annihilape: defiant adamant 32-32-0-0-2-0 * | ragefist protect drainpunch bulkup | sitrusberry leftovers
politoed: drizzle modest 32-0-0-32-2-0 * | protect weatherball icebeam muddywater | sitrusberry mysticwater leftovers
sableye: prankster careful 32-0-9-0-25-0 * | lightscreen reflect encore fakeout | lightclay sitrusberry
meowscarada: protean jolly 2-32-0-0-0-32 * | flowertrick knockoff uturn tripleaxel | choiceband choicescarf focussash`.trim().split('\n').map((line) => {
  const [head, moves, items = ''] = line.split(' | ');
  const [key, ability, nature, points] = head.split(/:? /);
  return [key, { ability, nature, points: points.split('-').map(Number), moves: moves.split(' '), items: items.split(' ').filter(Boolean) }];
});

// How many of a species' users, in percent, hold its usual Mega Stone.
const STONES = Object.fromEntries(`
heatran heatranite 19, garchomp garchompitez 28, raichu raichunitey 78, froslass froslassite 99, charizard charizarditey 95, staraptor staraptite 94,
salamence salamencite 97, golisopod golisopite 97, tyranitar tyranitarite 69, metagross metagrossite 88, floetteeternal floettite 98,
tatsugiri tatsugirinite 69, excadrill excadrite 3, latias latiasite 60, latios latiosite 30, gardevoir gardevoirite 94, gengar gengarite 88,
glimmora glimmoranite 35, blaziken blazikenite 68, meganium meganiumite 99, aerodactyl aerodactylite 28, greninjabond greninjite 39,
lucario lucarionitez 72, kangaskhan kangaskhanite 73, scizor scizorite 32, mawile mawilite 99, scrafty scraftinite 32, baxcalibur baxcalibrite 53,
scovillain scovillainite 95, gallade galladite 22, swampert swampertite 99, delphox delphoxite 99`.trim().split(/,\s*/).map((entry) => {
  const [species, stone, share] = entry.split(' ');
  return [species, { stone, share: Number(share) }];
}));

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const SETS = new Map(COMMON.map(([key, set]) => [key, { ...set, points: Object.fromEntries(STATS.map((stat, i) => [stat, set.points[i]]).filter(([, value]) => value > 0)) }]));

/** The common set of a species, or of the Mega Evolution that a stone gives it. */
const commonDoublesSet = (key) => (SETS.has(key) ? structuredClone(SETS.get(key)) : null);

module.exports = { RANKING, STONES, commonDoublesSet };
