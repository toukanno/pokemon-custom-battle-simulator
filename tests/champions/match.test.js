const { routeApi } = require('../../src/battleApi');
const { startMatch, playTurn, Table, decode } = require('../../src/champions/match');
const { LIMITS } = require('../../src/champions/clock');
const cpu = require('../../src/champions/cpu');
const { dex } = require('../../src/champions/dex');
const { checkTeam } = require('../../src/champions/team');
const data = require('../../src/champions/data.json');
const { TEAM, member, begin, act, readToken, writeToken, playOut, seededRandom } = require('./helpers');

const post = (path, body) => routeApi('POST', `/api/champions/${path}`, body);

describe('selection', () => {
  test('shows both teams but none of the opponent’s details', () => {
    const match = startMatch({ team: TEAM, opponentTeam: TEAM });
    expect(match.options).toMatchObject({ type: 'select', count: 3 });
    expect(match.view.opponent.team).toHaveLength(6);
    for (const pokemon of match.view.opponent.team) {
      expect(pokemon).toMatchObject({ item: null, ability: null, moves: [], seen: false, hp: 100, maxHp: 100 });
      expect(pokemon.stats).toBeUndefined();
    }
  });

  test('sends out the first pick and keeps the order', () => {
    const match = begin({ order: [4, 0, 2] });
    expect(match.view.player.active).toBe(4);
    expect(match.view.player.team.map(({ index }) => index)).toEqual([4, 0, 2]);
    expect(match.options.switches).toEqual([0, 2]);
  });

  test.each([[[0, 1]], [[0, 1, 1]], [[0, 1, 6]], [[0, 1, 2, 3]], [[0, 1, '2']], [undefined]])('rejects the pick %j', (order) => {
    const { battleId } = startMatch({ team: TEAM });
    expect(() => playTurn({ battleId, action: { type: 'select', order } })).toThrow();
  });

  test('running out of time keeps what was picked and fills the rest in order', () => {
    const { battleId } = startMatch({ team: TEAM });
    const match = playTurn({ battleId, action: { type: 'timeout', order: [5], ms: LIMITS.selection } });
    expect(match.view.player.team.map(({ index }) => index)).toEqual([5, 0, 1]);
    expect(match.clock.player).toBe(LIMITS.player);
  });
});

describe('hidden information', () => {
  test('the opponent’s HP is a percentage and only seen Pokémon are marked', () => {
    const match = begin();
    const { opponent } = match.view;
    expect(opponent.team.filter(({ seen }) => seen)).toHaveLength(1);
    expect(opponent.team.every(({ maxHp }) => maxHp === 100)).toBe(true);
  });

  test('nothing sent to the player names an item, ability or move that was not shown', () => {
    const hidden = [
      member('snorlax', 'immunity', 'chilanberry', ['curse', 'crunch']),
      member('milotic', 'competitive', 'rindoberry', ['surf', 'hypnosis']),
      member('gengar', 'cursedbody', 'colburberry', ['shadowball', 'thunderbolt']),
    ];
    const match = act(begin({ opponentTeam: hidden, order: [2, 0, 1] }), { type: 'move', move: 'curse' }, () => 0);
    const { battleId, ...visible } = match;
    const text = JSON.stringify(visible);
    for (const secret of ['chilanberry', 'rindoberry', 'colburberry', 'immunity', 'competitive']) expect(text.includes(secret)).toBe(false);
    // One turn has been played, so at most one of its moves can be known.
    expect(match.view.opponent.team.flatMap(({ moves }) => moves).length).toBeLessThanOrEqual(1);
    expect(battleId).toBeTruthy();
  });

  test('the CPU chooses the same when only hidden details of the player differ', () => {
    const variant = TEAM.map((entry, index) => (index === 0 ? { ...entry, item: 'yacheberry', ability: 'sandveil', nature: 'adamant', moves: ['outrage', 'crunch'] } : entry));
    for (const difficulty of cpu.DIFFICULTIES) {
      const answers = [TEAM, variant].map((team) => {
        const match = decode(begin({ team, difficulty }).battleId);
        // Compare the same position: the same seed and the same CPU picks.
        match.seed = [1, 2, 3, 4];
        match.turns[0].choices = [['p1', 'team 123'], ['p2', 'team 512']];
        return cpu.choose(new Table(match), difficulty, () => 0.5);
      });
      expect(answers[0]).toBe(answers[1]);
    }
  });

  test('a disguised Pokémon is not given away before the disguise falls', () => {
    const team = [member('zoroark', 'illusion', null, ['nightdaze', 'protect']), TEAM[2], TEAM[5]];
    const { battleId } = startMatch({ team: TEAM, opponentTeam: team });
    const token = readToken(battleId);
    token.turns = [{ phase: 'select', ms: 0, elapsed: 0, choices: [['p1', 'team 123'], ['p2', 'team 123']] }];
    const { state } = new Table(decode(writeToken(token))).logs.p1;
    expect(state.opponent.team[state.opponent.active].species).toBe('milotic');
    expect(state.opponent.team[0].seen).toBe(false);
  });
});

describe('time limits', () => {
  const played = (turns) => {
    const token = readToken(begin().battleId);
    return { ...token, turns: [...token.turns, ...turns] };
  };

  test('a turn that runs out uses the first move', () => {
    const match = act(begin({ order: [2, 0, 1] }), { type: 'timeout', ms: LIMITS.turn });
    const mine = match.events.find(({ type, side }) => type === 'move' && side === 'player');
    if (mine) expect(mine.move).toBe('bodyslam');
    expect(readToken(match.battleId).turns.at(-1)).toMatchObject({ idle: true, ms: LIMITS.turn });
    expect(readToken(match.battleId).turns.at(-1).choices[0]).toEqual(['p1', 'move bodyslam']);
  });

  test('two turns in a row without a choice lose the match, but one does not', () => {
    const once = act(begin({ order: [2, 0, 1], opponentTeam: [TEAM[5], TEAM[2], TEAM[3]] }), { type: 'timeout', ms: LIMITS.turn });
    expect(once.result).toBeNull();
    const twice = act(once, { type: 'timeout', ms: LIMITS.turn });
    expect(twice.result).toEqual({ winner: 'opponent', reason: 'idle' });
    expect(twice.options).toBeNull();

    const between = act(act(once, { type: 'move', move: 'curse' }), { type: 'timeout', ms: LIMITS.turn });
    expect(between.result?.reason).not.toBe('idle');
  });

  test('using up the seven minutes loses, whoever is ahead', () => {
    const { battleId } = begin();
    const token = readToken(battleId);
    // Nine decisions of 45 seconds, spent on a stall that hurts nobody.
    const stall = Array.from({ length: 9 }, () => ({ phase: 'turn', ms: 45_000, elapsed: 45_000, choices: [] }));
    const match = decode(writeToken({ ...token, turns: [...token.turns, ...stall] }));
    expect(match).not.toBeNull();
    const late = { battleId: writeToken(match), action: { type: 'timeout', ms: 15_000 } };
    expect(playTurn(late).result).toEqual({ winner: 'opponent', reason: 'playerTime' });
  });

  test('the last seconds of the seven minutes shorten the turn', () => {
    const stall = Array.from({ length: 9 }, () => ({ phase: 'turn', ms: 44_000, elapsed: 44_000, choices: [] }));
    const match = act({ battleId: writeToken(played(stall)) }, { type: 'move', move: 'protect', ms: 4_000 });
    expect(match.clock).toMatchObject({ player: 20_000, turn: 20_000 });
  });

  test('a match that reaches twenty minutes is a draw', () => {
    const slow = [{ phase: 'turn', ms: 1_000, elapsed: 19 * 60_000, choices: [] }];
    const match = act({ battleId: writeToken(played(slow)) }, { type: 'move', move: 'protect', ms: 1_000, elapsed: 60_000 });
    expect(match.result).toEqual({ winner: 'draw', reason: 'matchTime' });
  });

  test('time that arrives late counts as no choice, and nonsense is rejected', () => {
    const late = act(begin(), { type: 'move', move: 'swordsdance', ms: LIMITS.turn + 10_000 });
    expect(readToken(late.battleId).turns.at(-1).choices[0]).toEqual(['p1', 'move earthquake']);
    for (const ms of [-1, NaN, Infinity, '5']) expect(() => act(begin(), { type: 'move', move: 'protect', ms })).toThrow();
  });
});

describe('time spent away', () => {
  test('a page that slept for an hour costs one missed turn, not the match', () => {
    const match = act(begin({ order: [2, 0, 1], opponentTeam: [TEAM[5], TEAM[2], TEAM[3]] }),
      { type: 'timeout', ms: 3_600_000, elapsed: 3_610_000 });
    expect(match.result).toBeNull();
    expect(match.clock).toMatchObject({ idle: 1, player: LIMITS.player - LIMITS.turn, match: LIMITS.match - LIMITS.turn - 10_000 });
    expect(() => act(match, { type: 'timeout', ms: 48 * 3_600_000 })).not.toThrow();
  });

  test('the last seconds of the match shorten the turn, and running out of them is a draw', () => {
    const token = readToken(begin().battleId);
    token.turns.push({ phase: 'turn', ms: 1_000, elapsed: LIMITS.match - 12_000, choices: [] });
    const match = act({ battleId: writeToken(token) }, { type: 'move', move: 'protect', ms: 1_000, elapsed: 2_000 });
    expect(match.clock).toMatchObject({ match: 10_000, turn: 10_000 });
    expect(act(match, { type: 'timeout', ms: 6_000, elapsed: 10_000 }).result).toEqual({ winner: 'draw', reason: 'matchTime' });
  });
});

describe('moves sealed by Imprison', () => {
  const sealer = member('gengar', 'cursedbody', null, ['imprison', 'shadowball', 'sludgebomb', 'protect']);
  const sealed = member('gengar', 'cursedbody', null, ['shadowball', 'sludgebomb', 'protect', 'nastyplot']);
  const rest = [member('snorlax', 'thickfat', null, ['rest', 'curse', 'bodyslam']), member('milotic', 'marvelscale', null, ['recover'])];

  test.each(cpu.DIFFICULTIES)('the %s CPU finds another move', (difficulty) => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const random = seededRandom(seed);
      let match = begin({ team: [sealer, ...rest], opponentTeam: [sealed, ...rest], difficulty });
      match = act(match, { type: 'move', move: 'imprison' }, random);
      for (let turn = 0; turn < 4 && match.options?.type === 'move'; turn += 1) {
        match = act(match, { type: 'move', move: match.options.moves.at(-1).id }, random);
      }
      const { choices } = readToken(match.battleId).turns.at(-1);
      expect(choices.length).toBeGreaterThan(0);
      // The stored match has to replay, so only accepted choices may be in it.
      expect(() => new Table(decode(match.battleId))).not.toThrow();
    }
  });

  test('the player is told which move is sealed, and a timeout uses one that is not', () => {
    // The player's Gengar is sealed by the CPU's, whose moves are chosen here.
    const started = begin({ team: [sealed, ...rest], opponentTeam: [sealer, ...rest] });
    const token = readToken(started.battleId);
    token.turns[0].choices = [['p1', 'team 123'], ['p2', 'team 123']];
    token.turns.push({ phase: 'turn', ms: 1, elapsed: 1, choices: [['p1', 'move nastyplot'], ['p2', 'move imprison']] });
    const match = { battleId: writeToken(token) };
    let refusal;
    try {
      act(match, { type: 'move', move: 'shadowball' });
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toMatchObject({ statusCode: 409, details: { disabled: 'shadowball' } });
    const late = act(match, { type: 'timeout', ms: LIMITS.turn });
    expect(readToken(late.battleId).turns.at(-1).choices[0]).toEqual(['p1', 'move nastyplot']);
  });
});

test('the player’s own disguised Pokémon keeps its disguise on the field', () => {
  const team = [member('zoroark', 'illusion', null, ['nightdaze', 'protect']), TEAM[2], TEAM[5]];
  const { player } = begin({ team }).view;
  expect(player.active).toBe(0);
  expect(player.team.find(({ index }) => index === 0).species).toBe('zoroark');
  expect(player.shown).toMatchObject({ species: 'milotic', hp: player.team[0].hp, maxHp: player.team[0].maxHp });
});

describe('playing', () => {
  test('the same request always gives the same battle', () => {
    const match = begin();
    const action = { type: 'move', move: 'earthquake' };
    const [first, second] = [act(match, action, () => 0.5), act(match, action, () => 0.5)];
    expect(second).toEqual(first);
    const next = { type: 'timeout', ms: 1 };
    if (!first.result) expect(act(first, next, () => 0.5)).toEqual(act(second, next, () => 0.5));
  });

  test('Mega Evolution is offered to its holder and used with a move', () => {
    const match = begin({ order: [1, 0, 2], opponentTeam: [TEAM[2], TEAM[5], TEAM[3]] });
    expect(match.options.canMega).toBe(true);
    const next = act(match, { type: 'move', move: 'protect', mega: true });
    const active = next.view.player.team.find(({ index }) => index === 1);
    expect(active).toMatchObject({ species: 'charizardmegay', ability: 'drought' });
    expect(next.view.weather).toMatchObject({ id: 'sunnyday', turns: 4 });
    expect(next.options?.canMega ?? false).toBe(false);
    expect(() => act(begin(), { type: 'move', move: 'protect', mega: true })).toThrow('メガシンカ');
  });

  test('a choice item locks the first move', () => {
    const match = act(begin({ order: [4, 0, 1], opponentTeam: [TEAM[2], TEAM[5], TEAM[0]] }), { type: 'move', move: 'swordsdance' });
    if (match.options?.type !== 'move') return;
    expect(match.options.moves.filter(({ disabled }) => !disabled).map(({ id }) => id)).toEqual(['swordsdance']);
    expect(() => act(match, { type: 'move', move: 'closecombat' })).toThrow();
  });

  test('invalid actions are refused without changing the match', () => {
    const match = begin();
    for (const action of [
      { type: 'move', move: 'surf' }, { type: 'move' }, { type: 'switch', index: 0 }, { type: 'switch', index: 5 },
      { type: 'switch', index: '1' }, { type: 'select', order: [0, 1, 2] }, { type: 'constructor' },
    ]) expect(() => act(match, action)).toThrow();
    expect(act(match, { type: 'switch', index: 1 }).view.player.team[0].index).toBeDefined();
  });

  test('giving up ends the match', () => {
    const match = act(begin(), { type: 'forfeit' });
    expect(match).toMatchObject({ result: { winner: 'opponent', reason: 'forfeit' }, options: null, events: [] });
    // The returned token remembers it, so the match can't be picked up again.
    expect(post('turn', { battleId: match.battleId, action: { type: 'move', move: 'protect', ms: 1 } }).statusCode).toBe(409);
  });

  test.each(cpu.DIFFICULTIES)('matches against the %s CPU run to the end with readable messages', (difficulty) => {
    const random = seededRandom(11);
    for (let i = 0; i < 12; i += 1) {
      const responses = playOut(playTurn({
        battleId: startMatch({ team: post('random-team').payload.team, difficulty }, random).battleId,
        action: { type: 'select', order: [0, 1, 2], ms: 1 },
      }, random), random);
      const last = responses.at(-1);
      expect(['player', 'opponent', 'draw']).toContain(last.result?.winner);
      const texts = responses.flatMap(({ events }) => events.map(({ text }) => text));
      expect(texts.filter((text) => /undefined|null|NaN|[a-z]{3}/.test(text))).toEqual([]);
    }
  });
});

describe('API', () => {
  test('starts and plays a match', () => {
    const { payload: { team } } = post('random-team');
    const started = post('start', { team, difficulty: 'easy' });
    expect(started.statusCode).toBe(200);
    expect(post('turn', { battleId: started.payload.battleId, action: { type: 'select', order: [0, 1, 2], ms: 5 } }).statusCode).toBe(200);
  });

  test('explains what is wrong with a team', () => {
    const response = post('start', { team: TEAM.slice(0, 1) });
    expect(response).toMatchObject({ statusCode: 400, payload: { error: expect.stringContaining('3〜6匹') } });
    expect(post('start', { team: TEAM, difficulty: 'toString' }).statusCode).toBe(400);
    expect(post('start').statusCode).toBe(400);
    expect(post('nothing').statusCode).toBe(404);
  });

  test('refuses tokens that were changed by hand', () => {
    const token = readToken(begin().battleId);
    const broken = [
      undefined, '', '!!', 'e30', writeToken({ ...token, version: 1 }), writeToken({ ...token, seed: [1, 2, 3] }),
      writeToken({ ...token, difficulty: 'constructor' }), writeToken({ ...token, player: [] }),
      writeToken({ ...token, turns: [{ phase: 'turn', ms: 1, elapsed: 1, choices: [['p1', 'default']] }] }),
      writeToken({ ...token, turns: [...token.turns, { phase: 'turn', ms: 1, elapsed: 1, choices: [['p1', 'move surf']] }] }),
      writeToken({ ...token, turns: [null] }),
    ];
    for (const battleId of broken) {
      expect(post('turn', { battleId, action: { type: 'move', move: 'earthquake', ms: 1 } }).statusCode).toBe(400);
    }
  });

  test('a finished match takes no more actions', () => {
    const last = playOut(begin(), seededRandom(3)).at(-1);
    expect(last.result).not.toBeNull();
    expect(post('turn', { battleId: last.battleId, action: { type: 'timeout', ms: 1 } }).statusCode).toBe(409);
  });
});

test('a copied Pokémon does not show the exact stats of the original', () => {
  const ditto = { ...TEAM[2], species: 'ditto', ability: 'imposter', item: null, moves: ['transform'] };
  const match = begin({ team: [ditto, TEAM[2], TEAM[5]] });
  const own = match.view.player.team.find(({ index }) => index === match.view.player.active);
  expect(match.events.some(({ text }) => text.includes('変身した'))).toBe(true);
  expect(own.stats).toMatchObject({ atk: 68, def: 68, spe: 68 });
});

test('running out of time twice within one turn does not lose the match', () => {
  const { readClock, judgeClock } = require('../../src/champions/clock');
  const idle = (phase) => ({ phase, ms: 45_000, elapsed: 45_000, idle: true });
  expect(judgeClock(readClock([idle('turn'), idle('switch')]))).toBeNull();
  expect(judgeClock(readClock([idle('turn'), idle('switch'), idle('turn')]))).toEqual({ winner: 'opponent', reason: 'idle' });
});

test('a token whose history stops halfway is rejected', () => {
  const started = begin();
  const token = readToken(started.battleId);
  token.turns[0].choices = [['p1', 'team 123']];
  expect(() => act({ battleId: writeToken(token) }, { type: 'move', move: 'earthquake' })).toThrow(expect.objectContaining({ statusCode: 400 }));
});

describe('what differs from the simulator', () => {
  const partner = (species, item) => ({ ...member(species, data.species[species].set.ability, item, data.species[species].set.moves) });
  const enter = (team, opponentTeam) => {
    const match = { seed: [1, 2, 3, 4], difficulty: 'hard', player: checkTeam(team).team, opponent: checkTeam(opponentTeam).team, turns: [] };
    const table = new Table(match);
    table.choose('p1', 'team 123');
    table.choose('p2', 'team 123');
    return table;
  };

  test.each([['steelbeam', 'opponent'], ['flashcannon', 'player']])('the last two Pokémon fainting to %s: the winner is the %s', (move, winner) => {
    const lucario = member('lucario', 'innerfocus', null, [move]);
    const frail = member('mimikyu', 'disguise', null, ['swordsdance']);
    const table = enter([lucario, partner('garchomp', null), partner('heatran', null)], [frail, partner('garchomp', null), partner('heatran', null)]);
    for (const side of [table.side('p1'), table.side('p2')]) {
      for (const pokemon of side.pokemon.slice(1)) { pokemon.hp = 0; pokemon.fainted = true; }
      side.pokemonLeft = 1;
      side.active[0].hp = 1;
    }
    // Its disguise is gone, so the hit goes through.
    table.side('p2').active[0].formeChange('Mimikyu-Busted', null, true);
    table.choose('p1', `move ${move}`);
    table.choose('p2', 'move swordsdance');
    expect(table.battle.ended).toBe(true);
    expect(table.battle.winner).toBe(winner);
  });

  test('moves that could only fail can’t be chosen', () => {
    const skeledirge = member('typhlosion', data.species.typhlosion.set.ability, null, ['burnup', 'flamethrower']);
    const table = enter([skeledirge, partner('garchomp', null), partner('heatran', null)], [partner('dondozo', null), partner('garchomp', null), partner('heatran', null)]);
    const disabled = () => table.request('p1').active[0].moves.filter((entry) => entry.disabled).map(({ id }) => id);
    expect(disabled()).toEqual([]);
    table.choose('p1', 'move burnup');
    table.choose('p2', 'move rest');
    if (table.request('p1')?.active) expect(disabled()).toEqual(['burnup']);
    expect(dex.moves.get('spitup').onDisableMove).toBeInstanceOf(Function);
    expect(dex.moves.get('swallow').onDisableMove).toBeInstanceOf(Function);
    expect(dex.moves.get('doubleshock').onDisableMove).toBeInstanceOf(Function);
  });

  test('the matchups on the selection screen follow types and the player’s own ability', () => {
    const { options } = startMatch({
      team: [member('heatran', 'flashfire', null, ['magmastorm', 'earthpower']), partner('garchomp', null), partner('primarina', null)],
      opponentTeam: [partner('scizor', null), partner('garchomp', null), partner('charizard', null)],
    });
    expect(options.matchups).toHaveLength(3);
    // Fire on bug and steel, and nothing scizor's types do hurts much.
    expect(options.matchups[0][0]).toBe(2);
    expect(options.matchups[0][1]).toBeLessThan(0);
    expect(options.matchups[2][2]).toBeGreaterThan(0);
  });
});
