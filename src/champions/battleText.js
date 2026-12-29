/**
 * Lines for the battle log that a generic sentence would get wrong. `{0}` is the
 * Pokémon, `{1}` the move the line names. An empty string says nothing.
 * The wording is this simulator's own.
 */

const TRAPPING_MOVES = ['bind', 'wrap', 'firespin', 'whirlpool', 'sandtomb', 'magmastorm', 'infestation', 'clamp', 'snaptrap', 'thundercage'];

const START = {
  confusion: '{0}は混乱した！',
  substitute: '{0}の身代わりが現れた！',
  leechseed: '{0}に種を植えつけた！',
  yawn: '{0}の眠気を誘った！',
  taunt: '{0}は挑発に乗ってしまった！',
  encore: '{0}はアンコールに応えた！',
  attract: '{0}はメロメロになった！',
  focusenergy: '{0}は気合いが入っている！',
  flashfire: '{0}のほのお技が強くなった！',
  futuresight: '{0}は未来に攻撃を予知した！',
  curse: '{0}は呪いをかけられた！',
  healblock: '{0}はHPを回復できなくなった！',
  disable: '{0}の{1}を封じこめた！',
  torment: '{0}は同じ技を続けて出せなくなった！',
  imprison: '{0}は、自分が覚えている技を相手に使えなくした！',
  aquaring: '{0}は水のリングをまとった！',
  ingrain: '{0}は地面に根を張った！',
  magnetrise: '{0}は電磁力で浮かび上がった！',
  smackdown: '{0}は地面に撃ち落とされた！',
  uproar: '{0}は騒ぎはじめた！',
  charge: '{0}は電気をためた！',
  saltcure: '{0}は塩漬けになった！',
  syrupbomb: '{0}はあめまみれになった！',
  throatchop: '{0}は音の技を出せなくなった！',
  octolock: '{0}はたこがために捕まった！',
  noretreat: '{0}は逃げられない代わりに力がみなぎった！',
  gastroacid: '{0}の特性が効かなくなった！',
  slowstart: '{0}は調子が上がらない！',
  stockpile1: '{0}は力を1つたくわえた！',
  stockpile2: '{0}は力を2つたくわえた！',
  stockpile3: '{0}は力を3つたくわえた！',
  perish3: '', perish2: '{0}が倒れるまであと2ターン！', perish1: '{0}が倒れるまであと1ターン！', perish0: '{0}に滅びのときが来た！',
};

const END = {
  confusion: '{0}の混乱が解けた！',
  substitute: '{0}の身代わりは消えた……',
  leechseed: '{0}は種から逃れた！',
  yawn: '',
  taunt: '{0}の挑発の効果が解けた！',
  encore: '{0}のアンコールが終わった！',
  attract: '{0}はメロメロ状態から覚めた！',
  focusenergy: '',
  flashfire: '',
  futuresight: '{0}に予知した攻撃が届いた！',
  healblock: '{0}はHPを回復できるようになった！',
  disable: '{0}の技が使えるようになった！',
  torment: '{0}は同じ技を続けて出せるようになった！',
  magnetrise: '{0}は地面に下りた！',
  uproar: '{0}は静かになった！',
  slowstart: '{0}は調子を取り戻した！',
  stockpile: '{0}のたくわえた力がなくなった！',
  illusion: '',
  ...Object.fromEntries(TRAPPING_MOVES.map((id) => [id, '{0}は{1}から抜け出した！'])),
};

const ACTIVATE = {
  protect: '{0}は攻撃を防いだ！',
  confusion: '{0}は混乱している！',
  substitute: '{0}の身代わりが攻撃を受けた！',
  attract: '{0}は相手に見とれている！',
  trapped: '{0}はもう逃げられない！',
  battlebond: '', // the boosts that come with it are announced
  struggle: '{0}には出せる技がない！',
  destinybond: '{0}は相手を道連れにした！',
  endure: '{0}は攻撃をこらえた！',
  focusband: '{0}はきあいのハチマキで持ちこたえた！',
  sturdy: '{0}はがんじょうで持ちこたえた！',
  stickyweb: '{0}はねばねばネットに引っかかった！',
  safeguard: '{0}はしんぴのまもりに守られている！',
  mistyterrain: '{0}はミストフィールドに守られている！',
  psychicterrain: '{0}はサイコフィールドに守られている！',
  electricterrain: '{0}はエレキフィールドに守られている！',
  mist: '{0}はしろいきりに守られている！',
  quickguard: '{0}はファストガードに守られた！',
  wideguard: '{0}はワイドガードに守られた！',
  quickclaw: '{0}はせんせいのツメでいつもより速く動ける！',
  quickdraw: '{0}はクイックドロウでいつもより速く動ける！',
  custapberry: '{0}はイバンのみでいつもより速く動ける！',
  leppaberry: '{0}はヒメリのみで技のPPを回復した！',
  skillswap: '{0}は相手と特性を入れ替えた！',
  trick: '{0}は相手と持ち物を入れ替えた！',
  courtchange: '{0}はお互いの場の状態を入れ替えた！',
  guardsplit: '{0}は相手と守りの力を分け合った！',
  powersplit: '{0}は相手と攻めの力を分け合った！',
  speedswap: '{0}は相手と素早さを入れ替えた！',
  spite: '{0}の{1}のPPを減らした！',
  poltergeist: '{0}の{1}がひとりでに動きだした！',
  eeriespell: '{0}の{1}のPPを減らした！',
  lockon: '{0}は狙いを定めた！',
  mindreader: '{0}は狙いを定めた！',
  healbell: '{0}の鈴の音が響きわたった！',
  tidyup: '{0}は場をかたづけた！',
  ficklebeam: '{0}は全力で攻撃する！',
  ingrain: '{0}は根を張っていて動かない！',
  ...Object.fromEntries(TRAPPING_MOVES.map((id) => [id, '{0}は{1}に閉じ込められた！'])),
};

// Stances that last for one turn or until the next move.
const STANCE = {
  protect: '{0}は守りの体勢に入った！',
  endure: '{0}はこらえる体勢に入った！',
  focuspunch: '{0}は集中力を高めている！',
  beakblast: '{0}はくちばしを熱しはじめた！',
  roost: '',
  destinybond: '{0}は相手を道連れにしようとしている！',
  followme: '{0}は注目を集めた！',
  ragepowder: '{0}は注目を集めた！',
  quickguard: '{0}は素早い攻撃に備えた！',
  wideguard: '{0}は広い範囲の攻撃に備えた！',
  helpinghand: '{0}は味方に助けてもらう！',
  allyswitch: '',
  spotlight: '{0}は注目を集めた！',
};

const FIELD_START = {
  trickroom: '{0}時空がゆがんだ！', gravity: '{0}重力が強くなった！',
  magicroom: '{0}持ち物の効果が消える空間ができた！', wonderroom: '{0}防御と特防が入れ替わる空間ができた！',
};
const FIELD_END = {
  trickroom: '時空のゆがみが元に戻った！', gravity: '重力が元に戻った！',
  magicroom: '持ち物の効果が元に戻った！', wonderroom: '防御と特防が元に戻った！',
};

const fill = (text, ...values) => text.replace(/\{(\d)\}/g, (_, index) => values[index] ?? '');

module.exports = { START, END, ACTIVATE, STANCE, FIELD_START, FIELD_END, fill };
