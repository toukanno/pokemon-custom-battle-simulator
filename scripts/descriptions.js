/**
 * Short descriptions shown in the editor and in battle, written for this
 * simulator (the game's own texts are not copied). Moves not listed here are
 * described from the simulator's data by describeMove().
 */

const parse = (text) => Object.fromEntries(text.trim().split('\n').map((line) => {
  const [, id, note] = /^(\S+) (.+)$/.exec(line.trim());
  return [id, note];
}));

const ABILITIES = parse(`
overgrow HPが1/3以下になると、くさ技の威力が1.5倍になる。
chlorophyll 晴れの間、素早さが2倍になる。
thickfat ほのお技とこおり技のダメージが半分になる。
blaze HPが1/3以下になると、ほのお技の威力が1.5倍になる。
solarpower 晴れの間、特攻が1.5倍になるが、毎ターン最大HPの1/8が減る。
toughclaws 直接触れる技の威力が1.3倍になる。
drought 場に出ると、天気を晴れにする。
torrent HPが1/3以下になると、みず技の威力が1.5倍になる。
raindish 雨の間、毎ターン最大HPの1/16を回復する。
megalauncher 波動の技の威力が1.5倍になる。
swarm HPが1/3以下になると、むし技の威力が1.5倍になる。
sniper 急所に当てたときのダメージがさらに1.5倍になる。
adaptability タイプ一致の補正が1.5倍から2倍になる。
keeneye 命中率を下げられない。相手の回避率の上昇を無視する。
tangledfeet 混乱している間、相手の技が当たりにくくなる。
bigpecks 相手に防御を下げられない。
noguard お互いの技が必ず当たる。
intimidate 場に出ると、相手の攻撃を1段階下げる。
shedskin 毎ターンの終わりに1/3の確率で状態異常が治る。
unnerve 相手がきのみを使えなくなる。
static 直接触れてきた相手を30%の確率でまひさせる。
lightningrod でんき技を受けず、代わりに特攻が1段階上がる。
surgesurfer エレキフィールドの間、素早さが2倍になる。
electricsurge 場に出ると、エレキフィールドにする。
cutecharm 直接触れてきた異性の相手を30%の確率でメロメロにする。
magicguard 攻撃技以外ではダメージを受けない。
unaware 相手の能力変化を無視して、攻撃したり受けたりする。
magicbounce 相手の変化技の多くを受けずに跳ね返す。
flashfire ほのお技を受けず、受けた後は自分のほのお技の威力が1.5倍になる。メガシンカしても続く。
snowcloak 雪の間、相手の技が当たりにくくなる。
snowwarning 場に出ると、天気を雪にする。
competitive 相手に能力を下げられるたびに、特攻が2段階上がる。
frisk 場に出ると、相手の持ち物が分かる。
effectspore 直接触れてきた相手を30%の確率でどく、まひ、ねむりのどれかにする。
limber まひしない。
technician 威力60以下の技の威力が1.5倍になる。
furcoat 防御が2倍になる。
rattled むし、ゴースト、あくの技を受けるか、いかくされると、素早さが1段階上がる。
justified あく技のダメージを受けると、攻撃が1段階上がる。
rockhead 反動のある技を使っても反動を受けない。
synchronize 相手からどく、まひ、やけどにされると、相手も同じ状態にする。
innerfocus ひるまない。いかくも効かない。
trace 場に出ると、相手の特性を写し取る。
guts 状態異常の間、攻撃が1.5倍になる。やけどで物理技が弱まることもない。
steadfast ひるむたびに素早さが1段階上がる。
gluttony HPが1/4以下で使うきのみを、1/2以下で使う（今のルールには対象のきのみがない）。
innardsout 技で倒されたとき、直前に残っていたHPと同じ量のダメージを相手に与える。
oblivious メロメロにならず、ちょうはつといかくも効かない。
owntempo 混乱しない。いかくも効かない。
regenerator 交代で引っこむと、最大HPの1/3を回復する。
shellarmor 相手の技が急所に当たらない。
quickdraw 攻撃技を使うとき、30%の確率で先に動ける。
defiant 相手に能力を下げられるたびに、攻撃が2段階上がる。
cursedbody 攻撃を受けると、30%の確率でその技をしばらく使えなくする。
shadowtag 相手は交代できなくなる（ゴーストタイプと、かげふみの相手を除く）。
earlybird ねむりから普通の2倍の早さで目を覚ます。
scrappy ノーマル技とかくとう技がゴーストタイプにも当たる。いかくも効かない。
parentalbond 攻撃技を続けて2回当てる。2回目の威力は1/4。
illuminate 命中率を下げられない。相手の回避率の上昇を無視する。
naturalcure 交代で引っこむと、状態異常が治る。
analytic そのターンの最後に動くと、技の威力が1.3倍になる。
hugepower 攻撃が2倍になる。
soundproof 音の技を受けない。
filter 効果ばつぐんのダメージを3/4に減らす。
hypercutter 相手に攻撃を下げられない。
moldbreaker 相手の特性に邪魔されずに技を出せる。
moxie 技で相手を倒すたびに、攻撃が1段階上がる。
aerilate ノーマル技がひこうタイプになり、威力が1.2倍になる。
angerpoint 急所に受けると、攻撃が最大まで上がる。
sheerforce 追加効果がなくなる代わりに、その技の威力が1.3倍になる。
cudchew きのみを食べると、次のターンの終わりにもう一度だけ食べる。
imposter 場に出ると、目の前の相手に変身する。
waterabsorb みず技を受けず、代わりに最大HPの1/4を回復する。
hydration 雨の間、毎ターンの終わりに状態異常が治る。
voltabsorb でんき技を受けず、代わりに最大HPの1/4を回復する。
quickfeet 状態異常の間、素早さが1.5倍になる。
pressure 自分に向けた技を使った相手のPPを1多く減らす。
immunity どく、もうどくにならない。
multiscale HPが満タンのとき、受けるダメージが半分になる。
leafguard 晴れの間、状態異常にならない。
megasol 天気に関係なく、自分の技を晴れのときと同じように出せる。
dragonize ノーマル技がドラゴンタイプになり、威力が1.2倍になる。
insomnia ねむらない。
plus 味方にプラスかマイナスがいると、特攻が1.5倍になる（シングルでは効果なし）。
sapsipper くさ技を受けず、代わりに攻撃が1段階上がる。
damp だれも自爆する技を使えなくなる。
drizzle 場に出ると、天気を雨にする。
curiousmedicine 場に出ると、味方の能力変化を元に戻す（シングルでは効果なし）。
sturdy HPが満タンなら、どんな攻撃でもHPが1残る。一撃必殺も効かない。
overcoat 砂嵐のダメージと、粉や胞子の技を受けない。
sandforce 砂嵐の間、じめん、いわ、はがねの技の威力が1.3倍になる。砂嵐のダメージも受けない。
poisonpoint 直接触れてきた相手を30%の確率でどくにする。
swiftswim 雨の間、素早さが2倍になる。
lightmetal 自分の重さが半分になる。
skilllink 連続で当たる技が、いつも最大の回数当たる。
weakarmor 物理技を受けると、防御が1段階下がり、素早さが2段階上がる。
stalwart 自分の技が、みがわりを無視して当たる。技を引き寄せる効果も受けない。
sandstream 場に出ると、天気を砂嵐にする。
unburden 持ち物がなくなると、素早さが2倍になる。
speedboost 毎ターンの終わりに素早さが1段階上がる。
telepathy 味方の攻撃を受けない（シングルでは効果なし）。
pixilate ノーマル技がフェアリータイプになり、威力が1.2倍になる。
stall 同じ優先度の中で、いつも最後に動く。
prankster 変化技を先に出せる。ただし、あくタイプの相手には効かない。
heavymetal 自分の重さが2倍になる。
purepower 攻撃が2倍になる。
minus 味方にプラスかマイナスがいると、特攻が1.5倍になる（シングルでは効果なし）。
liquidooze HPを吸い取る技を受けると、回復する分だけ相手にダメージを与える。
stickyhold 相手に持ち物を取られない。
roughskin 直接触れてきた相手に、最大HPの1/8のダメージを与える。
strongjaw かみつく技の威力が1.5倍になる。
magmaarmor こおらない。
solidrock 効果ばつぐんのダメージを3/4に減らす。
whitesmoke 相手に能力を下げられない。
levitate じめん技と、まきびしなどの地面のわなを受けない。
cloudnine 場にいる間、天気の影響がなくなる。
toxicboost どく、もうどくの間、物理技の威力が2倍になる。
infiltrator リフレクターなどの壁や、みがわりを無視して攻撃できる。
marvelscale 状態異常の間、防御が1.5倍になる。
forecast 天気に合わせてタイプと姿が変わる。
colorchange 受けた技と同じタイプに変わる。
protean 場に出てから最初に使う技と同じタイプに変わる。
superluck 技が急所に当たりやすい。
sharpness 切る技の威力が1.5倍になる。
icebody 雪の間、毎ターン最大HPの1/16を回復する。
moody 毎ターン、どれか1つの能力が2段階上がり、別の1つが1段階下がる。
refrigerate ノーマル技がこおりタイプになり、威力が1.2倍になる。
clearbody 相手に能力を下げられない。
ironfist パンチの技の威力が1.2倍になる。
reckless 反動のある技の威力が1.2倍になる。
contrary 能力の上がり下がりが逆になる。
rivalry 相手が同じ性別なら威力が1.25倍、異性なら0.75倍になる。
klutz 自分の持ち物の効果が出ない。
sandveil 砂嵐の間、相手の技が当たりにくくなる。砂嵐のダメージも受けない。
auraguard 直接触れる技のダメージが半分になる。
anticipation 場に出たとき、相手が弱点の技や一撃必殺を持っていると分かる。
dryskin みず技を受けず、代わりに回復する。雨で回復し、晴れとほのお技に弱い。
poisontouch 直接触れる技を当てると、30%の確率で相手をどくにする。
pickpocket 持ち物がないとき、直接触れてきた相手の持ち物を奪う。
poisonheal どくの間、HPが減る代わりに毎ターン最大HPの1/8を回復する。
download 場に出ると、相手の防御と特防の低いほうに合わせて攻撃か特攻が1段階上がる。
flamebody 直接触れてきた相手を30%の確率でやけどさせる。
watercompaction みず技を受けると、防御が2段階上がる。
slowstart 場に出てから5ターンの間、攻撃と素早さが半分になる。
forewarn 場に出ると、相手の一番威力の高い技が分かる。
sandrush 砂嵐の間、素早さが2倍になる。砂嵐のダメージも受けない。
piercingdrill 直接触れる技は、相手が守っていても1/4のダメージを与える。
healer 味方の状態異常をときどき治す（シングルでは効果なし）。
mummy 直接触れてきた相手の特性をミイラに変える。
stench 攻撃を当てると、10%の確率で相手がひるむ。
aftermath 直接触れる技で倒されると、相手に最大HPの1/4のダメージを与える。
illusion 控えの最後のポケモンに化けて場に出る。攻撃を受けると解ける。
motordrive でんき技を受けず、代わりに素早さが1段階上がる。
eelevate じめん技と、まきびしなどの地面のわなを受けない。技で相手を倒すと、一番高い能力が1段階上がる。
slushrush 雪の間、素早さが2倍になる。
mimicry フィールドに合わせてタイプが変わる。
unseenfist 直接触れる技は、相手が守っていても1/4のダメージを与える。
bulletproof 玉や爆弾の技を受けない。
magician 持ち物がないとき、技を当てた相手の持ち物を奪う。
battlebond 技で相手を倒すと、攻撃、特攻、素早さが1段階上がる。1対戦に1回だけ。
pickup 持ち物がないとき、相手が使った道具を拾う。
cheekpouch きのみを食べると、最大HPの1/3も回復する。
galewings HPが満タンのとき、ひこう技を先に出せる。
shielddust 技の追加効果を受けない。
compoundeyes 技の命中率が1.3倍になる。
friendguard 味方のダメージを減らす（シングルでは効果なし）。
firemane ほのお技の威力が1.5倍になる。
flowerveil 自分と味方のくさタイプが、能力を下げられず状態異常にもならない（シングルではほぼ効果なし）。
symbiosis 味方に自分の持ち物を渡す（シングルでは効果なし）。
fairyaura 場にいる間、全員のフェアリー技の威力が上がる。
grasspelt グラスフィールドの間、防御が1.5倍になる。
stancechange 攻撃技を使うとブレードの姿、キングシールドを使うとシールドの姿になる。
aromaveil メロメロ、アンコール、ちょうはつ、いちゃもん、かなしばり、回復封じが効かない。
sweetveil 自分と味方がねむらない。
suctioncups 相手に無理やり交代させられない。
gooey 直接触れてきた相手の素早さを1段階下げる。
harvest 使ったきのみが、毎ターン1/2の確率で元に戻る。晴れなら必ず戻る。
longreach 自分の技が、相手に直接触れない技になる。
liquidvoice 音の技がみずタイプになる。
vitalspirit ねむらない。
merciless どくの相手への攻撃が必ず急所に当たる。
stamina 攻撃を受けるたびに、防御が1段階上がる。
waterbubble みず技の威力が2倍になり、ほのお技のダメージが半分になる。やけどもしない。
corrosion はがねタイプやどくタイプの相手もどくにできる。
queenlymajesty 相手の先制技を受けない。
receiver 倒れた味方の特性を受けつぐ（シングルでは効果なし）。
emergencyexit HPが1/2以下になると、引っこんで交代する。
disguise 1回だけ攻撃を防ぐ。そのとき最大HPの1/8が減る。
berserk 攻撃を受けてHPが1/2以下になると、特攻が1段階上がる。
grassysurge 場に出ると、グラスフィールドにする。
libero 場に出てから最初に使う技と同じタイプに変わる。
mirrorarmor 能力を下げる効果を、相手にそのまま返す。
runaway どんなときでも交代できる。
stakeout そのターンに交代で出てきた相手へのダメージが2倍になる。
ripen きのみの効果が2倍になる。
hustle 攻撃が1.5倍になるが、物理技の命中率が下がる。
sandspit 攻撃を受けると、天気を砂嵐にする。
punkrock 音の技の威力が1.3倍になり、受ける音の技のダメージは半分になる。
battlearmor 相手の技が急所に当たらない。
steelyspirit 自分と味方のはがね技の威力が1.5倍になる。
screencleaner 場に出ると、両方の場のリフレクターなどの壁を消す。
wanderingspirit 直接触れてきた相手と特性を入れ替える。
psychicsurge 場に出ると、サイコフィールドにする。
hungerswitch 毎ターンの終わりに姿が変わる。
transistor でんき技の威力が1.3倍になる。
dragonsmaw ドラゴン技の威力が1.5倍になる。
seedsower 攻撃を受けると、グラスフィールドにする。
purifyingsalt 状態異常にならず、ゴースト技のダメージが半分になる。
electromorphosis 攻撃を受けると、次のでんき技の威力が2倍になる。
guarddog いかくされると攻撃が1段階上がる。無理やり交代させられない。
spicyspray 攻撃を受けると、相手をやけどさせる。
opportunist 相手の能力が上がると、自分も同じだけ上がる。
zerotohero 一度引っこむと、次に出るときマイティフォルムになる。
eartheater じめん技を受けず、代わりに最大HPの1/4を回復する。
toxicdebris 物理技を受けると、相手の場にどくびしをまく。
fluffy 直接触れる技のダメージが半分になるが、ほのお技のダメージは2倍になる。
costar 場に出ると、味方の能力変化を写し取る（シングルでは効果なし）。
waterveil やけどしない。
commander 味方にヘイラッシャがいると、その口の中に入る（シングルでは効果なし）。
stormdrain みず技を受けず、代わりに特攻が1段階上がる。
specialorder 場に出ると、特攻が1段階上がる。
armortail 相手の先制技を受けない。
supremeoverlord 倒れた味方1匹につき、技の威力が10%ずつ上がる。
thermalexchange やけどしない。ほのお技を受けると攻撃が1段階上がる。
goodasgold 相手の変化技を受けない。
hospitality 場に出ると、味方のHPを少し回復する（シングルでは効果なし）。
heatproof ほのお技とやけどのダメージが半分になる。
supersweetsyrup 場に出ると、相手の回避率を1段階下げる。1対戦に1回だけ。
`);

const RESIST_BERRIES = {
  babiriberry: 'はがね', chartiberry: 'いわ', chopleberry: 'かくとう', cobaberry: 'ひこう', colburberry: 'あく', habanberry: 'ドラゴン', kasibberry: 'ゴースト',
  kebiaberry: 'どく', occaberry: 'ほのお', passhoberry: 'みず', payapaberry: 'エスパー', rindoberry: 'くさ', roseliberry: 'フェアリー', shucaberry: 'じめん',
  tangaberry: 'むし', wacanberry: 'でんき', yacheberry: 'こおり',
};
const TYPE_ITEMS = {
  silkscarf: 'ノーマル', charcoal: 'ほのお', mysticwater: 'みず', magnet: 'でんき', miracleseed: 'くさ', nevermeltice: 'こおり', blackbelt: 'かくとう',
  poisonbarb: 'どく', softsand: 'じめん', sharpbeak: 'ひこう', twistedspoon: 'エスパー', silverpowder: 'むし', hardstone: 'いわ', spelltag: 'ゴースト',
  dragonfang: 'ドラゴン', blackglasses: 'あく', metalcoat: 'はがね', fairyfeather: 'フェアリー',
};

const ITEMS = {
  ...Object.fromEntries(Object.entries(TYPE_ITEMS).map(([id, type]) => [id, `${type}技の威力が1.2倍になる。`])),
  ...Object.fromEntries(Object.entries(RESIST_BERRIES).map(([id, type]) => [id, `効果ばつぐんの${type}技を受けるとき、1回だけダメージを半分にする。`])),
  ...parse(`
chilanberry ノーマル技を受けるとき、1回だけダメージを半分にする。
ejectbutton 攻撃を受けると、1回だけ控えと交代する。
leek カモネギとネギガナイトの技が、とても急所に当たりやすくなる。
adrenalineorb いかくされると、1回だけ素早さが1段階上がる。
airballoon じめん技や、まきびしなどの地面のわなを受けない。攻撃を受けると割れてなくなる。
aspearberry こおりを1回だけ治す。
assaultvest 特防が1.5倍になるが、変化技を選べなくなる。
bigroot HPを吸い取る技などの回復量が1.3倍になる。
bindingband しめつける技で毎ターン与えるダメージが、最大HPの1/8から1/6に増える。
brightpowder 相手の技が少し当たりにくくなる（命中率0.9倍）。
cheriberry まひを1回だけ治す。
chestoberry ねむりを1回だけ治す。
choiceband 攻撃が1.5倍になるが、最初に選んだ技しか出せなくなる。
choicescarf 素早さが1.5倍になるが、最初に選んだ技しか出せなくなる。
choicespecs 特攻が1.5倍になるが、最初に選んだ技しか出せなくなる。
damprock 自分が降らせた雨が、5ターンから8ターンに延びる。
electricseed エレキフィールドのとき、1回だけ防御が1段階上がる。
expertbelt 効果ばつぐんの技のダメージが1.2倍になる。
flameorb ターンの終わりに、持たせたポケモンがやけどする。
focusband 倒される攻撃を受けても、10%の確率でHPが1残る。
focussash HPが満タンなら、倒される攻撃を受けても1回だけHPが1残る。
grassyseed グラスフィールドのとき、1回だけ防御が1段階上がる。
heatrock 自分が起こした晴れが、5ターンから8ターンに延びる。
icyrock 自分が降らせた雪が、5ターンから8ターンに延びる。
ironball 素早さが半分になり、じめん技が当たるようになる。
kingsrock 攻撃を当てると、10%の確率で相手がひるむ。
leftovers 毎ターンの終わりに、最大HPの1/16を回復する。
leppaberry PPがなくなった技のPPを、1回だけ10回復する。
lifeorb 技のダメージが1.3倍になるが、攻撃するたびに最大HPの1/10が減る。
lightball ピカチュウの攻撃と特攻が2倍になる。
lightclay リフレクターなどの壁が、5ターンから8ターンに延びる。
lumberry 状態異常か混乱を、1回だけ治す。
mentalherb メロメロ、アンコール、ちょうはつ、いちゃもん、かなしばり、回復封じを1回だけ治す。
metronome 同じ技を続けて出すたびに威力が上がる。最大で2倍になる。
mirrorherb 相手の能力が上がったとき、1回だけ同じだけ自分も上がる。
mistyseed ミストフィールドのとき、1回だけ特防が1段階上がる。
muscleband 物理技の威力が1.1倍になる。
normalgem 最初に出すノーマル技の威力が、1回だけ1.3倍になる。
oranberry HPが1/2以下になると、1回だけHPを10回復する。
pechaberry どく、もうどくを1回だけ治す。
persimberry 混乱を1回だけ治す。
psychicseed サイコフィールドのとき、1回だけ特防が1段階上がる。
quickclaw 20%の確率で、同じ優先度の中で先に動ける。
rawstberry やけどを1回だけ治す。
redcard 攻撃を受けると、1回だけ相手を無理やり交代させる。
rockyhelmet 直接触れてきた相手に、最大HPの1/6のダメージを与える。
scopelens 技が急所に当たりやすくなる。
shedshell どんなときでも交代できる。
shellbell 与えたダメージの1/8だけHPを回復する。
sitrusberry HPが1/2以下になると、1回だけ最大HPの1/4を回復する。
smoothrock 自分が起こした砂嵐が、5ターンから8ターンに延びる。
terrainextender 自分が広げたフィールドが、5ターンから8ターンに延びる。
toxicorb ターンの終わりに、持たせたポケモンがもうどくになる。
weaknesspolicy 効果ばつぐんの技を受けると、1回だけ攻撃と特攻が2段階上がる。
whiteherb 下がった能力を、1回だけ元に戻す。
widelens 技の命中率が1.1倍になる。
wiseglasses 特殊技の威力が1.1倍になる。
zoomlens 相手より後に動くと、技の命中率が1.2倍になる。
`),
};

const MOVES = parse(`
banefulbunker 相手の技を防ぐ。直接触れてきた相手をどくにする。続けて使うと失敗しやすい。
beakblast 先に構え、技を出す前に直接触れてきた相手をやけどさせる。最後のほうに動く。
belch きのみを食べた後でないと使えない。
burnup 使うと自分のほのおタイプがなくなる。ほのおタイプでないと失敗する。
clangoroussoul 最大HPの1/3を使って、攻撃、防御、特攻、特防、素早さを1段階ずつ上げる。
corrosivegas 相手の持ち物をなくす。
curse 自分の攻撃と防御を1段階上げ、素早さを1段階下げる。ゴーストタイプが使うと、最大HPの1/2を使って、相手に毎ターン最大HPの1/4のダメージを与える。
disable 相手が最後に使った技を4ターンの間、使えなくする。
doubleshock 使うと自分のでんきタイプがなくなる。でんきタイプでないと失敗する。
dragoncheer 味方の技を急所に当たりやすくする（シングルでは失敗する）。
electrify このターン、相手の技をでんきタイプに変える。
encore 相手は3ターンの間、最後に使った技しか出せなくなる。
fakeout 場に出て最初のターンだけ使える先制技。相手を必ずひるませる。
firstimpression 場に出て最初のターンだけ使える先制技。
freezedry みずタイプにも効果ばつぐんになる。
gravapple 相手の防御を1段階下げる。じゅうりょくの間は威力が1.5倍になる。
growth 自分の攻撃と特攻を1段階上げる。晴れなら2段階上げる。
infernalparade 30%の確率で相手をやけどさせる。相手が状態異常なら威力が2倍になる。
kingsshield 攻撃技を防ぐ。直接触れてきた相手の攻撃を1段階下げる。続けて使うと失敗しやすい。
lastresort 覚えているほかの技を全部使った後でないと失敗する。
noretreat 攻撃、防御、特攻、特防、素早さを1段階上げるが、交代できなくなる。
octolock 相手を交代できなくし、毎ターン防御と特防を1段階ずつ下げる。ゴーストタイプには効かない。
orderup 口の中のシャリタツの姿に応じて能力が上がる（シングルでは追加効果なし）。
protect そのターンの相手の技を防ぐ。続けて使うと失敗しやすい。
detect そのターンの相手の技を防ぐ。続けて使うと失敗しやすい。
ragefist 攻撃を受けた回数だけ威力が50ずつ上がる（最大350）。引っこむと元に戻る。
sandstorm 5ターンの間、天気を砂嵐にする。いわ、じめん、はがねタイプ以外は毎ターン最大HPの1/16が減る。いわタイプの特防が1.5倍になる。
snowscape 5ターンの間、天気を雪にする。こおりタイプの防御が1.5倍になる。
spikyshield 相手の技を防ぐ。直接触れてきた相手の最大HPの1/8を減らす。続けて使うと失敗しやすい。
strengthsap 相手の攻撃の値だけHPを回復し、相手の攻撃を1段階下げる。
stuffcheeks 持っているきのみを食べて、防御を2段階上げる。
toxicthread 相手をどくにし、素早さを2段階下げる。
trickortreat 相手にゴーストタイプを追加する。
wish 次のターンの終わりに、場にいる自分か交代した味方のHPを、使ったポケモンの最大HPの1/2だけ回復する。
covet 持ち物がないとき、相手の持ち物を奪う。
thief 持ち物がないとき、相手の持ち物を奪う。
knockoff 相手が持ち物を持っていると威力が1.5倍になり、その持ち物をなくす。
switcheroo 相手と持ち物を入れ替える。
trick 相手と持ち物を入れ替える。
acrobatics 持ち物がないと威力が2倍になる。
acupressure 命中率と回避率も含めた自分の能力のどれか1つが、ランダムに2段階上がる。
afteryou 自分のすぐ後に相手を動かす（シングルでは失敗する）。
allyswitch 味方と場所を入れ替わる（シングルでは失敗する）。
aquaring 毎ターン最大HPの1/16を回復する。
aromaticmist 味方の特防を1段階上げる（シングルでは失敗する）。
assurance そのターンに相手がもうダメージを受けていると、威力が2倍になる。
attract 相手が異性なら、メロメロにして2回に1回動けなくする。
aurawheel 自分の素早さを1段階上げる。姿によってタイプが変わる。
auroraveil 雪のときだけ使える。5ターンの間、受けるダメージを半分にする。
avalanche そのターンに相手の攻撃を受けていると、威力が2倍になる。
axekick 30%の確率で相手を混乱させる。外れると自分の最大HPの1/2が減る。
barbbarrage 50%の確率で相手をどくにする。相手がどくなら威力が2倍になる。
batonpass 能力変化やみがわりを引きついで、控えと交代する。
beatup 自分と、状態異常でない元気な控えの数だけ続けて攻撃する。
bellydrum 最大HPの1/2を使って、攻撃を最大まで上げる。
blizzard 10%の確率で相手をこおらせる。雪なら必ず当たる。
block 相手を交代できなくする。ゴーストタイプには効かない。
meanlook 相手を交代できなくする。ゴーストタイプには効かない。
bodypress 攻撃の代わりに自分の防御の値でダメージを決める。
bounce 1ターン目に跳び上がり、2ターン目に攻撃する。30%の確率で相手をまひさせる。
brickbreak 相手の場のリフレクターなどの壁を壊してから攻撃する。
psychicfangs 相手の場のリフレクターなどの壁を壊してから攻撃する。
ragingbull 相手の場のリフレクターなどの壁を壊してから攻撃する。姿によってタイプが変わる。
bugbite 相手がきのみを持っていると、代わりに食べて効果を得る。
pluck 相手がきのみを持っていると、代わりに食べて効果を得る。
ceaselessedge 当てると、相手の場にまきびしをまく。
stoneaxe 当てると、相手の場にステルスロックをまく。
charge 自分の特防を1段階上げ、次に出すでんき技の威力を2倍にする。
chillyreception 天気を雪にしてから、控えと交代する。
circlethrow 当てると、相手を控えのだれかと無理やり交代させる。最後に動く。
dragontail 当てると、相手を控えのだれかと無理やり交代させる。最後に動く。
roar 相手を控えのだれかと無理やり交代させる。最後に動く。
whirlwind 相手を控えのだれかと無理やり交代させる。最後に動く。
clearsmog 当てると、相手の能力変化を元に戻す。
coaching 味方の攻撃と防御を1段階上げる（シングルでは失敗する）。
comeuppance そのターンに受けたダメージを1.5倍にして返す。
metalburst そのターンに受けたダメージを1.5倍にして返す。
counter そのターンに受けた物理技のダメージを2倍にして返す。最後に動く。
mirrorcoat そのターンに受けた特殊技のダメージを2倍にして返す。最後に動く。
conversion 自分のタイプを、一番上の技と同じタイプに変える。
conversion2 自分のタイプを、相手が最後に使った技に強いタイプに変える。
copycat 直前に使われた技と同じ技を出す。
courtchange お互いの場にある、壁やわななどを入れ替える。
crushgrip 相手の残りHPが多いほど威力が高い（最大120）。
hardpress 相手の残りHPが多いほど威力が高い（最大100）。
darkestlariat 相手の能力変化を無視して攻撃する。
sacredsword 相手の能力変化を無視して攻撃する。
decorate 相手の攻撃と特攻を2段階上げる。
defog 相手の回避率を1段階下げ、お互いの場のわなやフィールド、相手の壁を消す。
destinybond 次に自分が動く前に相手の技で倒されると、相手も倒れる。続けて使うと失敗する。
dig 1ターン目に地面へもぐり、2ターン目に攻撃する。
dive 1ターン目に水へもぐり、2ターン目に攻撃する。
fly 1ターン目に空へ飛び、2ターン目に攻撃する。
phantomforce 1ターン目に姿を消し、2ターン目に攻撃する。相手の守りも破る。
doodle 自分の特性を、相手の特性と同じにする。
dragondarts 続けて2回攻撃する。
dragonenergy 自分の残りHPが少ないほど威力が下がる。
eruption 自分の残りHPが少ないほど威力が下がる。
waterspout 自分の残りHPが少ないほど威力が下がる。
electricterrain 5ターンの間、エレキフィールドにする。地面にいるとでんき技が1.3倍になり、ねむらない。
grassyterrain 5ターンの間、グラスフィールドにする。地面にいるとくさ技が1.3倍になり、毎ターン最大HPの1/16を回復し、受けるじしんとじならしの威力が半分になる。
mistyterrain 5ターンの間、ミストフィールドにする。地面にいると状態異常や混乱にならず、受けるドラゴン技の威力が半分になる。
psychicterrain 5ターンの間、サイコフィールドにする。地面にいるとエスパー技が1.3倍になり、先制技を受けない。
electroball 相手より素早いほど威力が高い。
gyroball 相手より遅いほど威力が高い。
electroshot 1ターン目に特攻を1段階上げ、2ターン目に攻撃する。雨ならすぐ攻撃する。
meteorbeam 1ターン目に特攻を1段階上げ、2ターン目に攻撃する。
solarbeam 1ターン目に力をため、2ターン目に攻撃する。晴れならすぐ攻撃する。ほかの天気では威力が半分になる。
solarblade 1ターン目に力をため、2ターン目に攻撃する。晴れならすぐ攻撃する。ほかの天気では威力が半分になる。
skyattack 1ターン目に力をため、2ターン目に攻撃する。急所に当たりやすく、30%の確率でひるませる。
endeavor 相手の残りHPを、自分の残りHPと同じにする。
endure そのターンはどんな攻撃を受けてもHPが1残る。続けて使うと失敗しやすい。
entrainment 相手の特性を、自分の特性と同じにする。
expandingforce サイコフィールドなら威力が1.5倍になる。
risingvoltage エレキフィールドで相手が地面にいると、威力が2倍になる。
explosion 攻撃した後、自分は倒れる。
selfdestruct 攻撃した後、自分は倒れる。
mistyexplosion 攻撃した後、自分は倒れる。ミストフィールドなら威力が1.5倍になる。
facade 自分がどく、まひ、やけどなら威力が2倍になる。
fairylock 次のターン、だれも交代できなくなる。
feint 相手のまもるなどを破って攻撃する。
fellstinger この技で相手を倒すと、攻撃が3段階上がる。
ficklebeam 30%の確率で威力が2倍になる。
finalgambit 自分の残りHPと同じ量のダメージを与え、自分は倒れる。
fissure 当たれば一撃で倒す。
guillotine 当たれば一撃で倒す。
horndrill 当たれば一撃で倒す。
sheercold 当たれば一撃で倒す。こおりタイプには効かない。
flail 自分の残りHPが少ないほど威力が高い（最大200）。
reversal 自分の残りHPが少ないほど威力が高い（最大200）。
flatter 相手の特攻を1段階上げて、混乱させる。
swagger 相手の攻撃を2段階上げて、混乱させる。
fling 持ち物を投げつける。威力と効果は持ち物によって変わる。
flyingpress かくとうとひこうの両方の相性でダメージが決まる。
focusenergy 技がとても急所に当たりやすくなる。
focuspunch 先に集中し、技を出す前に攻撃を受けると失敗する。
followme 相手の攻撃を自分に向ける（シングルでは失敗する）。
ragepowder 相手の攻撃を自分に向ける（シングルでは失敗する）。
forestscurse 相手にくさタイプを追加する。
foulplay 自分ではなく、相手の攻撃の値でダメージを決める。
futuresight 使ってから2ターン後に攻撃が当たる。
gastroacid 相手の特性の効果をなくす。
grassknot 相手が重いほど威力が高い（最大120）。
lowkick 相手が重いほど威力が高い（最大120）。
heatcrash 自分が相手より重いほど威力が高い（最大120）。
heavyslam 自分が相手より重いほど威力が高い（最大120）。
grassyglide グラスフィールドで地面にいると、先に攻撃できる。
gravity 5ターンの間、全員が地面にいる扱いになり、技が当たりやすくなる。
guardsplit 自分と相手の防御と特防を、足して半分ずつにする。
powersplit 自分と相手の攻撃と特攻を、足して半分ずつにする。
guardswap 相手と、防御と特防の能力変化を入れ替える。
powerswap 相手と、攻撃と特攻の能力変化を入れ替える。
speedswap 相手と素早さの値を入れ替える。
powertrick 自分の攻撃と防御を入れ替える。
haze 全員の能力変化を元に戻す。
healbell 味方全員の状態異常を治す。
healingwish 自分は倒れるが、次に出るポケモンのHPと状態異常を全部治す。
healpulse 相手のHPを最大HPの1/2回復する。
helpinghand 味方の技の威力を1.5倍にする（シングルでは失敗する）。
hex 相手が状態異常なら威力が2倍になる。
highjumpkick 外れると自分の最大HPの1/2が減る。
supercellslam 外れると自分の最大HPの1/2が減る。
howl 自分の攻撃を1段階上げる。
hurricane 30%の確率で相手を混乱させる。雨なら必ず当たり、晴れなら命中率が50になる。
thunder 30%の確率で相手をまひさせる。雨なら必ず当たり、晴れなら命中率が50になる。
icespinner 当てると、フィールドを消す。
imprison 相手は、自分も覚えている技を使えなくなる。
ingrain 毎ターン最大HPの1/16を回復するが、交代できなくなる。
instruct 相手に、最後に使った技をもう一度出させる。
jawlock お互いに交代できなくなる。どちらかがゴーストタイプなら効かない。
lashout そのターンに能力を下げられていると、威力が2倍になる。
lastrespects 倒れた味方1匹につき、威力が50ずつ上がる。
leechseed 毎ターン相手の最大HPの1/8を減らし、その分だけ自分が回復する。くさタイプには効かない。
lifedew 自分と味方のHPを最大HPの1/4回復する。
lightscreen 5ターンの間、受ける特殊技のダメージを半分にする。
reflect 5ターンの間、受ける物理技のダメージを半分にする。
lockon 次に出す技が必ず当たる。
magicpowder 相手をエスパータイプに変える。
soak 相手をみずタイプに変える。
magicroom 5ターンの間、全員の持ち物の効果をなくす。
wonderroom 5ターンの間、全員の防御と特防を入れ替える。
trickroom 5ターンの間、遅いポケモンから先に動く。最後に動く。
magneticflux 自分と味方のうち、特性がプラスかマイナスのポケモンの防御と特防を1段階上げる。
magnetrise 5ターンの間、じめん技を受けない。
matchagotcha 与えたダメージの1/2だけHPを回復する。20%の確率で相手をやけどさせる。
memento 自分は倒れるが、相手の攻撃と特攻を2段階下げる。
moonlight HPを最大HPの1/2回復する。晴れなら2/3、ほかの天気なら1/4になる。
morningsun HPを最大HPの1/2回復する。晴れなら2/3、ほかの天気なら1/4になる。
synthesis HPを最大HPの1/2回復する。晴れなら2/3、ほかの天気なら1/4になる。
mortalspin 相手をどくにし、自分の場のわなや、しめつける技などを取り除く。
rapidspin 自分の素早さを1段階上げ、自分の場のわなや、しめつける技などを取り除く。
nightshade いつも50のダメージを与える。
seismictoss いつも50のダメージを与える。
superfang 相手の残りHPを半分にする。
painsplit 自分と相手の残りHPを、足して半分ずつにする。
partingshot 相手の攻撃と特攻を1段階下げてから、控えと交代する。
payback 相手より後に動くと、威力が2倍になる。
perishsong 場にいる全員が、3ターン後に倒れる。交代すれば助かる。
pollenpuff 味方に使うと回復になる（シングルでは攻撃だけ）。
poltergeist 相手が持ち物を持っていないと失敗する。
powertrip 自分の能力が1段階上がっているごとに、威力が20ずつ上がる。
storedpower 自分の能力が1段階上がっているごとに、威力が20ずつ上がる。
psychup 相手の能力変化を写し取る。
psyshock 特殊技だが、相手の防御の値でダメージを決める。
quash 相手をそのターンの最後に動かす（シングルでは失敗する）。
quickguard そのターンの相手の先制技を防ぐ。
wideguard そのターンの全体を狙う技を防ぐ。
raindance 5ターンの間、天気を雨にする。みず技が1.5倍、ほのお技が半分になる。
sunnyday 5ターンの間、天気を晴れにする。ほのお技が1.5倍、みず技が半分になる。
recycle 使ってなくなった自分の持ち物を元に戻す。
reflecttype 自分のタイプを相手と同じにする。
rest HPと状態異常を全部治して、2ターンねむる。
revivalblessing 倒れた味方1匹を、HP半分で復活させる。
roleplay 自分の特性を、相手の特性と同じにする。
roost HPを最大HPの1/2回復する。そのターンの間、ひこうタイプでなくなる。
round 同じターンに先にだれかが使っていると、威力が2倍になる。
safeguard 5ターンの間、自分と味方が、相手から状態異常や混乱にされない。
scald 30%の確率で相手をやけどさせる。自分と相手のこおりを溶かす。
scorchingsands 30%の確率で相手をやけどさせる。自分と相手のこおりを溶かす。
shedtail 最大HPの1/2を使ってみがわりを出し、それを引きついで控えと交代する。
shellsidearm 物理と特殊のうち、ダメージが大きいほうになる。20%の確率で相手をどくにする。
shellsmash 防御と特防を1段階下げ、攻撃、特攻、素早さを2段階上げる。
simplebeam 相手の特性を、能力変化が2倍になる「たんじゅん」に変える。
skillswap 相手と特性を入れ替える。
sleeptalk ねむっているときだけ使える。覚えているほかの技のどれかを出す。
smackdown 当てると、空を飛ぶ相手にもじめん技が当たるようになる。
snore ねむっているときだけ使える。30%の確率で相手をひるませる。
sparklingaria 当てると、相手のやけどを治す。
spicyextract 相手の攻撃を2段階上げ、防御を2段階下げる。
spikes 相手の場にまき、出てきた相手にダメージを与える。3回まで重なる。飛んでいる相手には効かない。
toxicspikes 相手の場にまき、出てきた相手をどくにする。2回まくともうどくになる。飛んでいる相手には効かない。
stealthrock 相手の場にまき、出てきた相手にいわタイプの相性でダメージを与える。
stickyweb 相手の場にはり、出てきた相手の素早さを1段階下げる。飛んでいる相手には効かない。
spite 相手が最後に使った技のPPを4減らす。
stockpile 防御と特防を1段階上げて力をたくわえる。3回まで。
spitup たくわえるを使った回数が多いほど威力が高い。使うとたくわえがなくなる。
swallow たくわえるを使った回数が多いほどHPを回復する。使うとたくわえがなくなる。
steelbeam 使うと自分の最大HPの1/2が減る。
steelroller フィールドがないと失敗する。当てるとフィールドを消す。
stompingtantrum 前のターンの技が失敗していると、威力が2倍になる。
temperflare 前のターンの技が失敗していると、威力が2倍になる。
substitute 最大HPの1/4を使って、攻撃を代わりに受けるみがわりを出す。
suckerpunch 先制技。相手が攻撃技を選んでいないと失敗する。
upperhand 先制技。相手が先制攻撃を選んでいるときだけ成功し、必ずひるませる。
tailwind 4ターンの間、自分と味方の素早さが2倍になる。
taunt 3ターンの間、相手は変化技を使えなくなる。
teatime 場にいる全員が、持っているきのみを食べる。
terrainpulse フィールドで地面にいると威力が2倍になり、タイプもフィールドに合わせて変わる。
weatherball 天気が変わっていると威力が2倍になり、タイプも天気に合わせて変わる。
tidyup 場のわなとみがわりを全部片づけ、攻撃と素早さを1段階上げる。
topsyturvy 相手の能力変化を逆にする。
torment 相手は同じ技を続けて出せなくなる。
toxic 相手をもうどくにする。どくタイプが使うと必ず当たる。
transform 相手の姿、技、能力、特性を写し取る。
tripleaxel 続けて3回攻撃する。当たるたびに威力が20ずつ上がる。1回ごとに外れることがある。
uproar 3ターンの間、攻撃し続ける。その間はだれもねむらない。
venoshock 相手がどくなら威力が2倍になる。
worryseed 相手の特性を「ふみん」に変える。
yawn 次のターンの終わりに相手をねむらせる。交代すると効果はなくなる。
populationbomb 続けて最大10回攻撃する。1回ごとに外れることがあり、外れるとそこで終わる。
direclaw 30%の確率で相手をねむり、どく、まひのどれかにする。
triattack 20%の確率で相手をまひ、やけど、こおりのどれかにする。
spiritshackle 当てると、相手を交代できなくする。
alluringvoice そのターンに能力が上がった相手を混乱させる。
burningjealousy そのターンに能力が上がった相手をやけどさせる。
clangingscales 自分の防御を1段階下げる。
scaleshot 続けて2〜5回攻撃する。その後、自分の防御を1段階下げ、素早さを1段階上げる。
earthquake あなをほるで地面にいる相手には、ダメージが2倍になる。
surf ダイビングで水中にいる相手には、ダメージが2倍になる。
eeriespell 相手が最後に使った技のPPを3減らす。
gigatonhammer 続けて2回は出せない。
glaiverush 次に自分が動くまで、相手の技が必ず当たり、受けるダメージが2倍になる。
throatchop 2ターンの間、相手は音の技を使えなくなる。
`);

// ---- Moves whose effect follows from their data ----

const STATS = { atk: '攻撃', def: '防御', spa: '特攻', spd: '特防', spe: '素早さ', accuracy: '命中率', evasion: '回避率' };
const STATUSES = { brn: 'やけどさせる', par: 'まひさせる', slp: 'ねむらせる', frz: 'こおらせる', psn: 'どくにする', tox: 'もうどくにする' };
const VOLATILES = { flinch: 'ひるませる', confusion: '混乱させる', saltcure: '塩漬けにして毎ターン最大HPの1/16を減らす（みず、はがねタイプは1/8）', syrupbomb: 'あめまみれにして3ターンの間、素早さを1段階ずつ下げる', healblock: '2ターンの間、回復できなくする', sparklingaria: '' };

function describeBoosts(boosts, who) {
  const groups = new Map();
  for (const [stat, stages] of Object.entries(boosts)) groups.set(stages, [...(groups.get(stages) ?? []), STATS[stat]]);
  return [...groups].map(([stages, stats]) => `${who}の${stats.join('、')}を${Math.abs(stages)}段階${stages > 0 ? '上げる' : '下げる'}`);
}

function describeEffect(effect, chance) {
  const often = chance && chance < 100 ? `${chance}%の確率で` : '';
  const parts = [];
  if (effect.status) parts.push(`${often}相手を${STATUSES[effect.status]}`);
  if (VOLATILES[effect.volatileStatus]) parts.push(`${often}相手を${VOLATILES[effect.volatileStatus]}`);
  if (effect.boosts) parts.push(...describeBoosts(effect.boosts, `${often}相手`));
  if (effect.self?.boosts) parts.push(...describeBoosts(effect.self.boosts, `${often}自分`));
  return parts;
}

const share = ([part, whole]) => (whole === 100 && part === 33 ? '1/3' : `${part}/${whole}`);

/** Describes a move from the simulator's data; empty if it only deals damage. */
function describeMove(move) {
  if (MOVES[move.id]) return MOVES[move.id];
  const parts = [];
  if (move.category !== 'Status' && move.priority > 0) parts.push('先に攻撃できる');
  if (move.category !== 'Status' && move.accuracy === true) parts.push('必ず当たる');
  const targetsSelf = ['self', 'allies', 'adjacentAllyOrSelf'].includes(move.target);
  if (move.flags.recharge) parts.push('使った次のターンは動けない');
  if (move.boosts) parts.push(...describeBoosts(move.boosts, targetsSelf ? '自分' : '相手'));
  if (move.heal) parts.push(`HPを最大HPの${share(move.heal)}回復する`);
  if (move.status) parts.push(`相手を${STATUSES[move.status]}`);
  if (move.volatileStatus === 'confusion') parts.push('相手を混乱させる');
  if (move.volatileStatus === 'partiallytrapped') parts.push('4〜5ターンの間、相手を交代できなくして毎ターン最大HPの1/8を減らす');
  if (move.self?.volatileStatus === 'lockedmove') parts.push('2〜3ターン続けて攻撃し、終わると自分が混乱する');
  if (Array.isArray(move.multihit)) parts.push(`続けて${move.multihit[0]}〜${move.multihit[1]}回攻撃する`);
  else if (move.multihit) parts.push(`続けて${move.multihit}回攻撃する`);
  if (move.willCrit) parts.push('必ず急所に当たる');
  else if (move.critRatio > 1) parts.push('急所に当たりやすい');
  if (move.selfSwitch) parts.push('攻撃した後、控えと交代する');
  if (move.drain) parts.push(`与えたダメージの${share(move.drain)}だけHPを回復する`);
  if (move.recoil) parts.push(`与えたダメージの${share(move.recoil)}を自分も受ける`);
  if (move.self?.boosts) parts.push(...describeBoosts(move.self.boosts, '自分'));
  for (const effect of move.secondaries ?? (move.secondary ? [move.secondary] : [])) parts.push(...describeEffect(effect, effect.chance));
  return parts.length ? `${parts.join('。')}。` : '';
}

module.exports = { ABILITIES, ITEMS, describeMove };
