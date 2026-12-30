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

const opponent = (log, index = 0) => log.state.opponent.team[index];

test('an item that was used up stays gone, and one that comes back is held again', () => {
  const { log } = read('|-enditem|p2a: 0|Sitrus Berry|[eat]', '|-heal|p2a: 0|60/100|[from] item: Sitrus Berry');
  expect(opponent(log)).toMatchObject({ item: null, lostItem: 'sitrusberry' });
  log.read(['|-item|p2a: 0|Sitrus Berry|[from] ability: Harvest']);
  expect(opponent(log)).toMatchObject({ item: 'sitrusberry', ability: 'harvest' });
  expect(log.events.at(-1).text).toBe('相手のミミッキュはオボンのみを取り戻した！');
});

test('abilities and items are credited to their owner', () => {
  const { log, texts } = read(
    '|-item|p2a: 0|Life Orb|[from] ability: Frisk|[of] p1a: 0', '|-heal|p1a: 0|150/162|[from] item: Shell Bell|[of] p2a: 0',
    '|-damage|p1a: 0|130/162|[from] item: Rocky Helmet|[of] p2a: 0', '|cant|p2a: 0|ability: Queenly Majesty|Bullet Punch|[of] p1a: 0',
  );
  expect(log.state.player.team[0]).toMatchObject({ ability: 'frisk', item: 'shellbell' });
  expect(opponent(log)).toMatchObject({ ability: 'queenlymajesty', item: 'rockyhelmet' });
  expect(texts.slice(-2)).toEqual(['相手のミミッキュのじょおうのいげん！', 'サーフゴーはバレットパンチを出せない！']);
});

test('a Berry thrown at a Pokémon is not taken for its own', () => {
  const { log } = read('|-heal|p2a: 0|90/100|[from] item: Sitrus Berry|[of] p1a: 0', '|-enditem|p1a: 0|Sitrus Berry|[from] move: Fling');
  expect(opponent(log).item).toBeNull();
});

test('stolen and eaten items say who took them', () => {
  const { log, texts } = read(
    '|-item|p1a: 0|Life Orb|[from] ability: Magician|[of] p2a: 0', '|-enditem|p2a: 0|Oran Berry|[from] stealeat|[move] Bug Bite|[of] p1a: 0',
    '|-enditem|p1a: 0|Leftovers|[silent]|[from] ability: Pickpocket|[of] p1a: 0', '|-item|p2a: 0|Leftovers|[from] ability: Pickpocket|[of] p1a: 0',
  );
  expect(texts).toEqual([
    'サーフゴーは相手のミミッキュからいのちのたまを奪った！', 'サーフゴーは相手のミミッキュのオレンのみを食べた！', '相手のミミッキュはサーフゴーからたべのこしを奪った！',
  ]);
  expect(log.state.player.team[0]).toMatchObject({ ability: 'magician', item: null });
  expect(opponent(log)).toMatchObject({ ability: 'pickpocket', item: 'leftovers' });
});

test("the player's own items extend the weather, terrains and screens", () => {
  const start = (item) => new BattleLog('p1', [{ item, ability: 'goodasgold' }]).read(START);
  const { state } = start('heatrock').read(['|move|p1a: 0|Sunny Day|p1a: 0', '|-weather|SunnyDay']);
  expect(state.weather.turns).toBe(8);
  expect(start('terrainextender').read(['|move|p1a: 0|Misty Terrain|', '|-fieldstart|move: Misty Terrain']).state.fields[0].turns).toBe(8);
  expect(start('lightclay').read(['|-sidestart|p1: player|Reflect']).state.player.conditions[0].turns).toBe(8);
  expect(start('heatrock').read(['|move|p2a: 0|Sunny Day|p2a: 0', '|-weather|SunnyDay']).state.weather.turns).toBe(5);
});

test('Baton Pass and Shed Tail hand over what they pass', () => {
  const before = ['|-boost|p2a: 0|atk|2', '|-start|p2a: 0|Substitute', '|-start|p2a: 0|confusion'];
  const boosted = read(...before, '|switch|p2a: 1|Ribombee, L50, F|100/100|[from] Baton Pass').log;
  expect(opponent(boosted, 1)).toMatchObject({ boosts: { atk: 2 }, effects: [{ id: 'substitute' }, { id: 'confusion' }] });
  expect(opponent(boosted)).toMatchObject({ boosts: {}, effects: [] });
  const shed = read(...before, '|switch|p2a: 1|Ribombee, L50, F|100/100|[from] Shed Tail').log;
  expect(opponent(shed, 1)).toMatchObject({ boosts: {}, effects: [{ id: 'substitute' }] });
  expect(opponent(read(...before, '|switch|p2a: 1|Ribombee, L50, F|100/100|[from] U-turn').log, 1)).toMatchObject({ boosts: {}, effects: [] });
});

test('moves are still noted after a change of type, and Future Sight is no state of its user', () => {
  const { log } = read(
    '|move|p2a: 0|Shadow Sneak|p1a: 0', '|-start|p2a: 0|typechange|Ghost|[from] ability: Protean', '|move|p2a: 0|Play Rough|p1a: 0', '|-start|p2a: 0|Future Sight',
  );
  expect(opponent(log)).toMatchObject({ moves: ['shadowsneak', 'playrough'], effects: [] });
});

test('states that count are shown once, in Japanese', () => {
  const { log } = read('|-start|p2a: 0|stockpile1', '|-start|p2a: 0|stockpile2', '|-start|p2a: 0|fallen1|[silent]');
  expect(opponent(log).effects.map(({ ja }) => ja)).toEqual(['たくわえる×2', 'そうだいしょう（倒れた味方1）']);
});

test('leaving the field undoes a changed form, type and ability', () => {
  const { log } = read(
    '|-ability|p2a: 0|Insomnia|Disguise|[from] move: Worry Seed', '|-formechange|p2a: 0|Mimikyu-Busted|', '|-start|p2a: 0|typechange|Water',
  );
  expect(opponent(log)).toMatchObject({ ability: 'insomnia', types: ['water'] });
  log.read(['|switch|p2a: 1|Ribombee, L50, F|100/100']);
  expect(opponent(log)).toMatchObject({ species: 'mimikyu', ability: 'disguise', types: ['ghost', 'fairy'] });
});

test('a move both the disguise and the real Pokémon know is credited to both', () => {
  const log = new BattleLog('p1').read([
    '|poke|p2|Milotic, F|', '|poke|p2|Zoroark, M|', '|switch|p2a: 0|Milotic, L50, F|100/100', '|move|p2a: 0|Protect|p2a: 0',
    '|switch|p2a: 0|Milotic, L50, F|100/100', '|move|p2a: 0|Protect|p2a: 0', '|replace|p2a: 1|Zoroark, L50, M',
  ]);
  expect([opponent(log).moves, opponent(log, 1).moves]).toEqual([['protect'], ['protect']]);
});

test('a Pokémon that fainted in disguise is counted once the real one appears', () => {
  const log = new BattleLog('p1').read([
    '|poke|p1|Gholdengo|', '|poke|p2|Milotic, F|', '|poke|p2|Zoroark, M|', '|switch|p1a: 0|Gholdengo, L50|162/162', '|switch|p2a: 0|Milotic, L50, F|100/100',
    '|move|p2a: 0|Memento|p1a: 0', '|faint|p2a: 0', '|switch|p2a: 0|Milotic, L50, F|100/100',
  ]);
  expect(opponent(log)).toMatchObject({ fainted: false, hp: 100, moves: [] });
  expect(opponent(log, 1)).toMatchObject({ species: 'zoroark', fainted: true, ability: 'illusion', moves: ['memento'] });
});

test('Mega Evolution names the Pokémon before and after', () => {
  const log = new BattleLog('p1').read([
    '|poke|p2|Floette-Eternal, F|', '|switch|p2a: 0|Floette-Eternal, L50, F|100/100',
    '|detailschange|p2a: 0|Floette-Mega, L50, F', '|-mega|p2a: 0|Floette|Floettite',
  ]);
  expect(log.events.at(-1).text).toBe('相手のフラエッテ（えいえん）はメガフラエッテにメガシンカした！');
});

test('trapping is listed until the other Pokémon leaves', () => {
  const { log } = read('|-activate|p2a: 0|trapped', '|-item|p1a: 0|Leftovers|[from] move: Covet|[of] p2a: 0', '|-endability|p2a: 0');
  expect(opponent(log)).toMatchObject({ item: null, lostItem: 'leftovers', effects: [{ id: 'trapped' }, { id: 'gastroacid' }] });
  log.read(['|switch|p1a: 0|Gholdengo, L50|162/162']);
  expect(opponent(log).effects.map(({ id }) => id)).toEqual(['gastroacid']);
});

test('stats that change together are told in one line', () => {
  const { log } = read('|switch|p2a: 0|Garchomp, L50|100/100', '|move|p1a: 0|Tickle|p2a: 0', '|-unboost|p2a: 0|atk|1', '|-unboost|p2a: 0|def|1', '|move|p1a: 0|Screech|p2a: 0', '|-unboost|p2a: 0|def|2');
  const lines = log.events.filter(({ type }) => type === 'stat');
  expect(lines.map(({ text }) => text)).toEqual([expect.stringContaining('攻撃と防御が下がった！'), expect.stringContaining('防御がぐーんと下がった！')]);
  expect(lines[0].state.opponent.team[0].boosts).toEqual({ atk: -1, def: -1 });
});

test('the colour of the opponent’s HP is the simulator’s, not worked out from a rounded percentage', () => {
  const { log } = read('|switch|p2a: 0|Garchomp, L50|100/100', '|-damage|p2a: 0|50/100g');
  expect(opponent(log)).toMatchObject({ hp: 50, level: 'high' });
  log.read(['|-damage|p2a: 0|50/100y']);
  expect(opponent(log)).toMatchObject({ hp: 50, maxHp: 100, level: 'mid' });
});
