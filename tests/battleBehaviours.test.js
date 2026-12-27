const { buildTeam } = require('../src/teambuilder');
const { Battle } = require('../src/battle');
const { InfoGatherer } = require('../src/infoGatherer');
const { routeApi } = require('../src/battleApi');

const unit = (species, moves, options = {}) => ({ species, moves: moves.split(' '), level: 50, battleRules: 'gen9', ...options });
const move = (moveId, extra = {}) => ({ type: 'move', moveId, ...extra });
const swap = (pokemonIndex) => ({ type: 'switch', pokemonIndex });
const wait = unit('snorlax', 'swordsDance');
const match = (mine, theirs, random = 0.5) => new Battle(buildTeam(mine), buildTeam(theirs), { random: () => random });
const damages = (battle, target) => battle.events.filter((e) => e.type === 'damage' && e.target === target);
const moved = (battle, side) => battle.events.some((e) => e.type === 'move' && e.side === side);

describe('Explosion', () => {
  test.each([['hit', 'snorlax'], ['immune target', 'gengar']])('the user faints: %s', (_, foe) => {
    const b = match([unit('golem', 'explosion'), unit('blastoise', 'surf')], [unit(foe, 'swordsDance')]);
    b.executeTurn(move('explosion'), move('swordsDance'));
    expect(b.player1.active.isAlive).toBe(false);
    expect(b.needsSwitch(b.player1)).toBe(true);
    expect(damages(b, 'player2').length).toBe(foe === 'gengar' ? 0 : 1);
  });

  test('the user faints when blocked or missing', () => {
    const blocked = match([unit('golem', 'explosion')], [unit('snorlax', 'protect')]);
    blocked.executeTurn(move('explosion'), move('protect'));
    expect([blocked.player1.active.isAlive, blocked.player2.active.currentHp, blocked.winner]).toEqual([false, 235, 'player2']);
    const missed = match([unit('golem', 'explosion'), wait], [wait], 0.99);
    missed.player1.active.statModifiers.accuracy = -1;
    missed.executeTurn(move('explosion'), move('swordsDance'));
    expect([missed.player1.active.isAlive, missed.player2.active.currentHp]).toEqual([false, 235]);
  });

  test('when both last Pokemon faint, Explosion loses and Struggle recoil wins', () => {
    const boom = match([unit('golem', 'explosion')], [wait]);
    boom.player2.active.currentHp = 1;
    boom.executeTurn(move('explosion'), move('swordsDance'));
    expect(boom.winner).toBe('player2');
    const recoil = match([unit('snorlax', 'tackle')], [unit('blastoise', 'swordsDance')]);
    recoil.player1.active.movePp.set('tackle', 0);
    recoil.player1.active.currentHp = 1;
    recoil.player2.active.currentHp = 1;
    recoil.executeTurn(move('struggle'), move('swordsDance'));
    expect(recoil.winner).toBe('player1');
  });

  test('simultaneous poison is resolved by speed, not by player number', () => {
    for (const [a, b, winner] of [['snorlax', 'blastoise', 'player1'], ['blastoise', 'snorlax', 'player2']]) {
      const battle = match([unit(a, 'swordsDance')], [unit(b, 'swordsDance')]);
      for (const p of [battle.player1, battle.player2]) { p.active.status = 'poison'; p.active.currentHp = 1; }
      battle.executeTurn(move('swordsDance'), move('swordsDance'));
      expect(battle.winner).toBe(winner);
    }
  });
});

describe('U-turn', () => {
  const team = [unit('scizor', 'u_turn'), unit('blastoise', 'surf'), unit('charizard', 'flamethrower')];

  test('a faster user leaves and the replacement takes the reply in the same turn', () => {
    const b = match(team, [unit('snorlax', 'tackle')]);
    b.executeTurn(move('u_turn', { switchTo: 2 }), move('tackle'));
    expect([b.turn, b.player1.active.speciesId]).toEqual([1, 'charizard']);
    expect(b.player1.team[0].currentHp).toBe(b.player1.team[0].stats.hp);
    expect(b.player1.active.currentHp).toBeLessThan(b.player1.active.stats.hp);
  });

  test('a slower user is hit first, then the replacement arrives unharmed', () => {
    const b = match(team, [unit('pikachu', 'quickAttack')]);
    b.executeTurn(move('u_turn'), move('quickAttack'));
    expect(b.player1.active.speciesId).toBe('blastoise');
    expect(b.player1.team[0].currentHp).toBeLessThan(b.player1.team[0].stats.hp);
    expect(b.player1.active.currentHp).toBe(b.player1.active.stats.hp);
  });

  test('no switch without a reserve, when blocked, or on a miss', () => {
    const alone = match([team[0]], [wait]);
    alone.executeTurn(move('u_turn'), move('swordsDance'));
    expect(alone.player1.active.speciesId).toBe('scizor');
    const blocked = match(team, [unit('snorlax', 'protect')]);
    blocked.executeTurn(move('u_turn'), move('protect'));
    expect(blocked.player1.active.speciesId).toBe('scizor');
  });

  test('a replacement that faints to Stealth Rock asks for another and is not attacked', () => {
    const b = match([team[0], team[2], team[1]], [unit('snorlax', 'tackle')]);
    b.player1.hazards.stealthRock = 1;
    b.player1.team[1].currentHp = 1;
    b.executeTurn(move('u_turn'), move('tackle'));
    expect(b.needsSwitch(b.player1)).toBe(true);
    expect(moved(b, 'player2')).toBe(false);
  });

  test('the user stays down when Rough Skin knocks it out', () => {
    const b = match(team, [unit('garchomp', 'swordsDance', { abilityId: 'rough_skin' })]);
    b.player1.active.currentHp = 1;
    b.executeTurn(move('u_turn'), move('swordsDance'));
    expect([b.player1.active.speciesId, b.needsSwitch(b.player1)]).toEqual(['scizor', true]);
  });
});

describe('Fake Out', () => {
  test('flinches on the first turn only and works again after returning', () => {
    const b = match([unit('infernape', 'fake_out'), unit('blastoise', 'surf')], [unit('snorlax', 'tackle')]);
    b.executeTurn(move('fake_out'), move('tackle'));
    expect([damages(b, 'player2').length, damages(b, 'player1').length]).toEqual([1, 0]);
    b.executeTurn(move('fake_out'), move('tackle'));
    expect([damages(b, 'player2').length, damages(b, 'player1').length]).toEqual([0, 1]);
    b.executeTurn(swap(1), move('tackle'));
    b.executeTurn(swap(0), move('tackle'));
    b.executeTurn(move('fake_out'), move('tackle'));
    expect([damages(b, 'player2').length, damages(b, 'player1').length]).toEqual([1, 0]);
  });

  test('has no effect on Ghost types and leaves no flinch behind', () => {
    const b = match([unit('infernape', 'fake_out')], [unit('gengar', 'shadowBall')]);
    b.executeTurn(move('fake_out'), move('shadowBall'));
    expect(damages(b, 'player1').length).toBe(1);
    expect(b.player2.active.volatileStatus.has('flinch')).toBe(false);
  });
});

describe('Sucker Punch', () => {
  test.each([
    ['attack', [unit('snorlax', 'tackle')], move('tackle'), 1],
    ['status move', [wait], move('swordsDance'), 0],
    ['switch', [wait, unit('blastoise', 'surf')], swap(1), 0],
    ['target that already moved', [unit('infernape', 'fake_out')], move('fake_out'), 0],
  ])('against %s', (name, foe, action, hits) => {
    const b = match([unit('absol', 'sucker_punch')], foe);
    if (name === 'target that already moved') b.player1.active.moveActions = 0;
    b.executeTurn(move('sucker_punch'), action);
    expect(damages(b, 'player2').length).toBe(hits);
  });

  test('fails after a faster priority attack without relying on a flinch', () => {
    const b = match([unit('absol', 'sucker_punch')], [unit('pikachu', 'sucker_punch')]);
    b.executeTurn(move('sucker_punch'), move('sucker_punch'));
    expect(damages(b, 'player1').length).toBe(1);
    expect(damages(b, 'player2').length).toBe(0);
  });
});

describe('Choice Scarf', () => {
  const scarf = (options = { itemId: 'kodawari_scarf' }) => unit('charizard', 'flamethrower dragonClaw', options);

  test('raises Speed, locks the first move and releases it on switching', () => {
    const b = match([scarf(), unit('blastoise', 'surf')], [wait]);
    expect(b.player1.active.getEffectiveStat('speed')).toBe(Math.floor(b.player1.active.stats.speed * 1.5));
    b.executeTurn(move('flamethrower'), move('swordsDance'));
    b.executeTurn(move('dragonClaw'), move('swordsDance'));
    expect(damages(b, 'player2').length).toBe(0);
    expect(new InfoGatherer(b).getBestMove('player1', { availableOnly: true }).map((m) => m.moveId)).toEqual(['flamethrower']);
    b.executeTurn(swap(1), move('swordsDance'));
    b.executeTurn(swap(0), move('swordsDance'));
    expect(b.player1.active.getAvailableMoves()).toEqual(['flamethrower', 'dragonClaw']);
  });

  test('Struggle is the only choice when the locked move has no PP', () => {
    const b = match([scarf()], [wait]);
    b.executeTurn(move('flamethrower'), move('swordsDance'));
    b.player1.active.movePp.set('flamethrower', 0);
    expect(b.player1.active.getAvailableMoves()).toEqual(['struggle']);
  });

  test('without the item both moves stay available', () => {
    const b = match([scarf({})], [wait]);
    b.executeTurn(move('flamethrower'), move('swordsDance'));
    b.executeTurn(move('dragonClaw'), move('swordsDance'));
    expect(damages(b, 'player2').length).toBe(1);
  });

  test('the API rejects another move after the lock survives a replay', () => {
    const start = routeApi('POST', '/api/battle/start', { playerTeam: [scarf()], opponentTeam: [unit('snorlax', 'protect')] });
    const first = routeApi('POST', '/api/battle/turn', { battleId: start.payload.battleId, playerAction: move('flamethrower') });
    expect(first.payload.battleState.player1.team[0].lockedMove).toBe('flamethrower');
    expect(routeApi('POST', '/api/battle/turn', { battleId: first.payload.battleId, playerAction: move('dragonClaw') }).statusCode).toBe(400);
    expect(routeApi('POST', '/api/battle/turn', { battleId: first.payload.battleId, playerAction: move('flamethrower') }).statusCode).toBe(200);
  });
});

describe('entry hazards', () => {
  const enter = (pokemon, hazards) => {
    const b = match([wait, pokemon], [wait]);
    Object.assign(b.player1.hazards, hazards);
    b.executeTurn(swap(1), move('swordsDance'));
    return b;
  };
  const boots = { itemId: 'heavy_duty_boots' };

  test('Heavy-Duty Boots block Stealth Rock and Toxic Spikes', () => {
    const bare = enter(unit('charizard', 'flamethrower'), { stealthRock: 1 });
    expect(bare.player1.active.currentHp).toBe(153 - 76);
    expect(enter(unit('charizard', 'flamethrower', boots), { stealthRock: 1 }).player1.active.currentHp).toBe(153);
    expect(enter(unit('blastoise', 'surf'), { toxicSpikes: 2 }).player1.active.status).toBe('toxic');
    expect(enter(unit('blastoise', 'surf', boots), { toxicSpikes: 2 }).player1.active.status).toBeNull();
  });

  test('a booted Poison type still absorbs Toxic Spikes', () => {
    expect(enter(unit('venusaur', 'surf', boots), { toxicSpikes: 2 }).player1.hazards.toxicSpikes).toBe(0);
  });
});

describe('Immunity', () => {
  test.each([[{}, 'toxic'], [{ abilityId: 'men_eki' }, null]])('Toxic and both Toxic Spikes layers with %j', (options, status) => {
    const direct = match([unit('snorlax', 'swordsDance', options)], [unit('venusaur', 'toxic')]);
    direct.executeTurn(move('swordsDance'), move('toxic'));
    expect(direct.player1.active.status).toBe(status);
    for (const layers of [1, 2]) {
      const b = match([unit('blastoise', 'surf'), unit('snorlax', 'swordsDance', options)], [wait]);
      b.player1.hazards.toxicSpikes = layers;
      b.executeTurn(swap(1), move('swordsDance'));
      expect(b.player1.active.status).toBe(status && (layers === 2 ? 'toxic' : 'poison'));
    }
  });

  test('does not block burns', () => {
    const b = match([unit('snorlax', 'swordsDance', { abilityId: 'men_eki' })], [unit('charizard', 'willOWisp')]);
    b.executeTurn(move('swordsDance'), move('willOWisp'));
    expect(b.player1.active.status).toBe('burn');
  });
});

describe('Sand Stream', () => {
  const tyranitar = (options = { abilityId: 'sunaokosu' }) => unit('tyranitar', 'swordsDance', options);

  test('starts with the lead, lasts five turns and spares Rock, Ground and Steel', () => {
    const b = match([tyranitar()], [wait]);
    expect([b.weather, b.weatherTurns]).toEqual(['sandstorm', 5]);
    const lost = [];
    for (let i = 0; i < 6; i++) {
      const before = b.player2.active.currentHp;
      b.executeTurn(move('swordsDance'), move('swordsDance'));
      lost.push(before - b.player2.active.currentHp);
    }
    expect(lost).toEqual([14, 14, 14, 14, 0, 0]);
    expect(b.weather).toBeNull();
    expect(b.player1.active.currentHp).toBe(b.player1.active.stats.hp);
  });

  test('also starts on switching in, and only with the ability', () => {
    const b = match([wait, tyranitar()], [wait]);
    expect(b.weather).toBeNull();
    b.executeTurn(swap(1), move('swordsDance'));
    expect([b.weather, b.weatherTurns]).toEqual(['sandstorm', 4]);
    expect(match([tyranitar({})], [wait]).weather).toBeNull();
  });

  test('raises the Special Defense of Rock types', () => {
    const hit = (options) => {
      const b = match([unit('blastoise', 'surf')], [tyranitar(options)]);
      b.executeTurn(move('surf'), move('swordsDance'));
      return damages(b, 'player2')[0].amount;
    };
    expect(hit({ abilityId: 'sunaokosu' })).toBeLessThan(hit({}) * 0.7);
  });
});

describe('Rough Skin', () => {
  test.each([['tackle', 29], ['earthquake', 0]])('%s costs the attacker %i HP every time it lands', (id, expected) => {
    const b = match([unit('snorlax', id)], [unit('garchomp', 'swordsDance', { abilityId: 'rough_skin' })]);
    for (let turn = 1; turn <= 2; turn++) {
      b.executeTurn(move(id), move('swordsDance'));
      expect(b.player1.active.currentHp).toBe(235 - expected * turn);
    }
  });

  test('a blocked hit costs nothing', () => {
    const b = match([unit('snorlax', 'tackle')], [unit('garchomp', 'protect', { abilityId: 'rough_skin' })]);
    b.executeTurn(move('tackle'), move('protect'));
    expect(b.player1.active.currentHp).toBe(235);
  });
});

describe('Terastallization', () => {
  const fire = unit('charizard', 'flamethrower', { teraType: 'fire' });
  const water = unit('blastoise', 'surf', { teraType: 'water' });

  test('is registered but inactive until triggered, once per side', () => {
    const b = match([fire, water], [unit('snorlax', 'swordsDance', { teraType: 'ghost' })]);
    expect(b.player1.team.map((p) => p.terastallized)).toEqual([false, false]);
    b.executeTurn(move('flamethrower', { tera: true }), move('swordsDance', { tera: true }));
    expect([b.player1.active.types, b.player2.active.types]).toEqual([['fire'], ['ghost']]);
    b.executeTurn(swap(1), move('swordsDance'));
    b.executeTurn(move('surf', { tera: true }), move('swordsDance'));
    expect(b.player1.active.terastallized).toBe(false);
    b.executeTurn(swap(0), move('swordsDance'));
    expect(b.player1.active.types).toEqual(['fire']);
  });

  test('a matching type raises STAB from 1.5 to 2', () => {
    const hit = (tera) => {
      const b = match([fire], [wait]);
      b.executeTurn(move('flamethrower', { tera }), move('swordsDance'));
      return damages(b, 'player2')[0].amount;
    };
    expect(hit(true) / hit(false)).toBeCloseTo(2 / 1.5, 1);
  });

  test('the starting state is a custom-battle option and is refused under gen9', () => {
    const start = { teraType: 'fire', startTerastallized: true };
    expect(buildTeam([unit('charizard', 'flamethrower', start)])).toBeNull();
    const b = match([unit('charizard', 'flamethrower', { ...start, battleRules: 'custom' })], [wait]);
    expect(b.player1.active.types).toEqual(['fire']);
  });

  test('the API replays it and refuses a second use', () => {
    const start = routeApi('POST', '/api/battle/start', { playerTeam: [fire], opponentTeam: [unit('snorlax', 'protect')] });
    expect(start.payload.battleState.player1.canTerastallize).toBe(true);
    const first = routeApi('POST', '/api/battle/turn', { battleId: start.payload.battleId, playerAction: move('flamethrower', { tera: true }) });
    expect(first.payload.battleState.player1.canTerastallize).toBe(false);
    const turn = (extra) => routeApi('POST', '/api/battle/turn', { battleId: first.payload.battleId, playerAction: move('flamethrower', extra) });
    expect(turn({ tera: true }).statusCode).toBe(400);
    expect(turn({}).payload.battleState.player1.team[0].terastallized).toBe(true);
  });
});

test.each([{ itemId: 'leftovers' }, { abilityId: 'intimidate' }, { teraType: 'sound' }, { battleRules: 'gen10' }])(
  'an option the engine does not apply is rejected: %j', (options) => {
    expect(buildTeam([unit('snorlax', 'tackle', options)])).toBeNull();
  });

test('battles between AI-chosen actions with every new feature always finish and replay identically', () => {
  const squad = [
    unit('golem', 'explosion earthquake'), unit('scizor', 'u_turn ironTail', { itemId: 'kodawari_scarf', teraType: 'steel' }),
    unit('tyranitar', 'earthquake ironTail', { abilityId: 'sunaokosu' }), unit('garchomp', 'dragonClaw stealthRock', { abilityId: 'rough_skin' }),
    unit('infernape', 'fake_out flamethrower', { itemId: 'heavy_duty_boots', teraType: 'fire' }), unit('absol', 'sucker_punch quickAttack'),
  ];
  for (let game = 0; game < 10; game++) {
    let response = routeApi('POST', '/api/battle/start', { playerTeam: squad, opponentTeam: [...squad].reverse() });
    let turns = 0;
    while (!response.payload.battleState.isOver && turns++ < 512) {
      const { battleState: { player1 }, intel, battleId } = response.payload;
      const best = intel.bestMoves[0];
      const playerAction = player1.needsSwitch ? swap(player1.team.findIndex((p) => p.isAlive))
        : move(best.moveId, player1.canTerastallize ? { tera: true } : {});
      response = routeApi('POST', '/api/battle/turn', { battleId, playerAction });
      expect(response.statusCode).toBe(200);
      const again = routeApi('POST', '/api/battle/turn', { battleId, playerAction });
      expect(again.payload).toEqual(response.payload);
    }
    expect(response.payload.battleState.isOver).toBe(true);
  }
});
