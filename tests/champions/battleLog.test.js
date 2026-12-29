const { BattleLog } = require('../../src/champions/battleLog');

const START = [
  '|poke|p1|Gholdengo|', '|poke|p2|Mimikyu, F|', '|poke|p2|Ribombee, F|',
  '|switch|p1a: 0|Gholdengo, L50|162/162', '|switch|p2a: 0|Mimikyu, L50, F|100/100',
];

/** The messages a list of log lines gives the first player. */
function read(...lines) {
  const log = new BattleLog('p1').read(START);
  const shown = log.events.length;
  return { log, texts: log.read(lines).events.slice(shown).map(({ text }) => text) };
}

test('causes the data has no entry for are named in Japanese', () => {
  const { texts } = read(
    '|-activate|p1a: 0|move: Struggle', '|-damage|p1a: 0|122/162|[from] recoil', '|-damage|p2a: 0|87/100|[from] pokemon: Mimikyu-Busted',
    '|-start|p2a: 0|move: Heal Block', '|-start|p2a: 0|Disable|Rain Dance', '|-activate|p2a: 0|move: Spite|Rain Dance|4', '|-start|p2a: 0|stockpile2',
  );
  expect(texts).toEqual([
    'サーフゴーには出せる技がない！', '反動でサーフゴーに40のダメージ！', 'ばけのかわで相手のミミッキュに13%のダメージ！',
    '相手のミミッキュはHPを回復できなくなった！', '相手のミミッキュのあまごいを封じこめた！', '相手のミミッキュのあまごいのPPを減らした！',
    '相手のミミッキュは力を2つたくわえた！',
  ]);
});

test('a trapping move and an added type are told apart from an ability going off', () => {
  const { log, texts } = read(
    '|-activate|p2a: 0|move: Whirlpool|[of] p1a: 0', '|-end|p2a: 0|Whirlpool|[partiallytrapped]', '|-start|p2a: 0|typeadd|Grass|[from] move: Forest\'s Curse',
  );
  expect(texts).toEqual(['相手のミミッキュはうずしおに閉じ込められた！', '相手のミミッキュはうずしおから抜け出した！', '相手のミミッキュにくさタイプが追加された！']);
  expect(log.state.opponent.team[0].types).toEqual(['ghost', 'fairy', 'grass']);
  log.read(['|switch|p2a: 1|Ribombee, L50, F|100/100']);
  expect(log.state.opponent.team[0].types).toEqual(['ghost', 'fairy']);
});

test('an item shown by Poltergeist is remembered', () => {
  const { log, texts } = read('|-activate|p2a: 0|move: Poltergeist|Life Orb');
  expect(texts).toEqual(['相手のミミッキュのいのちのたまがひとりでに動きだした！']);
  expect(log.state.opponent.team[0].item).toBe('lifeorb');
});

test('an ability is shown before what it does', () => {
  const { texts } = read(
    '|-status|p1a: 0|par|[from] ability: Static|[of] p2a: 0', '|-immune|p2a: 0|[from] ability: Levitate', '|-fail|p2a: 0|unboost|Attack|[from] ability: Clear Body|[of] p2a: 0',
  );
  expect(texts).toEqual([
    '相手のミミッキュのせいでんき！', 'サーフゴーはまひ状態になった！', '相手のミミッキュのふゆう！', '相手のミミッキュには効かない……',
    '相手のミミッキュのクリアボディ！', '相手のミミッキュの能力は下がらない！',
  ]);
});
