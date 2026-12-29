const { Battle } = require('@pkmn/sim');
const { dex, format } = require('../../src/champions/dex');
const { checkTeam, toSimulatorTeam } = require('../../src/champions/team');
const data = require('../../src/champions/data.json');
const { TEAM, member } = require('./helpers');

/**
 * What Champions changed from the main series, as listed by Serebii
 * (updatedattacks, updatedabilities, newabilities, megaabilities; read on
 * 2026-12-29). They guard against losing the changes in an engine update.
 */

const [, , SNORLAX, , , MILOTIC] = TEAM;
const bench = (used) => [SNORLAX, MILOTIC, TEAM[0]].filter(({ species }) => !used.includes(species)).slice(0, 2);

/** Plays `turns` with one Pokémon a side in front, and returns the battle. */
function duel(mine, theirs, turns, seed = '1,2,3,4') {
  const team = (front) => {
    const checked = checkTeam([front, ...bench([front.species])]);
    expect(checked.errors).toBeUndefined();
    return toSimulatorTeam(checked.team);
  };
  const game = new Battle({ formatid: format.id, format, seed, p1: { name: 'player', team: team(mine) }, p2: { name: 'opponent', team: team(theirs) } }, dex);
  game.choose('p1', 'team 123');
  game.choose('p2', 'team 123');
  for (const [p1, p2] of turns) {
    game.choose('p1', p1);
    game.choose('p2', p2);
  }
  return game;
}

test.each(`growth,grass,status,0,,20|screech,normal,status,0,100,20|crabhammer,water,physical,100,95,12|rockslide,rock,physical,75,95,12
slash,normal,physical,80,100,20|bonerush,ground,physical,30,90,12|steelwing,steel,physical,70,100,20|metalsound,steel,status,0,100,20
ironhead,steel,physical,80,100,16|frostbreath,ice,special,60,100,12|nightdaze,dark,special,90,95,12|moonblast,fairy,special,95,100,16
firstimpression,bug,physical,100,100,12|spiritshackle,ghost,physical,90,100,12|firelash,fire,physical,90,100,16|tropkick,grass,physical,85,100,16
beakblast,flying,physical,120,100,8|snipeshot,water,special,85,100,16|snaptrap,steel,physical,35,100,16|appleacid,grass,special,90,100,12
gravapple,grass,physical,90,100,12|meteorassault,fighting,physical,170,100,8|direclaw,poison,physical,80,100,16|psyshieldbash,psychic,physical,90,90,12
mountaingale,ice,physical,120,85,12|infernalparade,ghost,special,65,100,16|makeitrain,steel,special,120,95,8|syrupbomb,grass,special,60,90,12`
  .split(/[|\n]/).map((row) => row.trim().split(',')))('%s has its new numbers', (id, type, category, power, accuracy, pp) => {
  expect(data.moves[id]).toMatchObject({ type, category, power: Number(power), accuracy: accuracy ? Number(accuracy) : null, pp: Number(pp) });
  const move = dex.moves.get(id);
  expect([move.type.toLowerCase(), move.category.toLowerCase(), move.basePower]).toEqual([type, category, Number(power)]);
});

test.each([['rockslide', 20], ['ironhead', 20], ['moonblast', 10], ['direclaw', 30], ['nightdaze', 40], ['infernalparade', 30]])(
  '%s has its effect %i%% of the time', (id, chance) => { expect(dex.moves.get(id).secondary.chance).toBe(chance); }
);

test('Freeze-Dry no longer freezes', () => {
  expect(dex.moves.get('freezedry').secondary ?? null).toBeNull();
});

test('new Mega Evolutions have the ability the game gives them', () => {
  const abilities = {
    raichumegax: 'electricsurge', raichumegay: 'noguard', clefablemega: 'magicbounce', victreebelmega: 'innardsout', starmiemega: 'hugepower',
    dragonitemega: 'multiscale', meganiummega: 'megasol', feraligatrmega: 'dragonize', skarmorymega: 'stalwart', chimechomega: 'levitate',
    absolmegaz: 'sharpness', staraptormega: 'contrary', garchompmegaz: 'levitate', lucariomegaz: 'auraguard', froslassmega: 'snowwarning',
    heatranmega: 'watercompaction', emboarmega: 'moldbreaker', excadrillmega: 'piercingdrill', scolipedemega: 'shellarmor', scraftymega: 'intimidate',
    eelektrossmega: 'eelevate', chandeluremega: 'infiltrator', golurkmega: 'unseenfist', chesnaughtmega: 'bulletproof', delphoxmega: 'levitate',
    greninjamega: 'protean', pyroarmega: 'firemane', floettemega: 'fairyaura', malamarmega: 'contrary', barbaraclemega: 'toughclaws',
    dragalgemega: 'regenerator', hawluchamega: 'noguard', crabominablemega: 'ironfist', golisopodmega: 'toughclaws', drampamega: 'berserk',
    falinksmega: 'defiant', scovillainmega: 'spicyspray', glimmoramega: 'adaptability', baxcaliburmega: 'thermalexchange',
  };
  for (const [id, ability] of Object.entries(abilities)) expect([id, data.megas[id]?.ability]).toEqual([id, ability]);
});

describe('new abilities', () => {
  test('Piercing Drill does a quarter of the damage through Protect', () => {
    const excadrill = member('excadrill', 'moldbreaker', 'excadrite', ['ironhead']);
    const bulky = member('snorlax', 'thickfat', null, ['protect', 'amnesia']);
    const damage = (answer) => {
      const [target] = duel(excadrill, bulky, [['move ironhead mega', answer]]).p2.pokemon;
      return target.maxhp - target.hp;
    };
    const [guarded, open] = [damage('move protect'), damage('move amnesia')];
    expect(guarded).toBeGreaterThan(0);
    expect(guarded / open).toBeGreaterThan(0.2);
    expect(guarded / open).toBeLessThan(0.3);
  });

  test('Mega Sol lets Solar Beam go off at once', () => {
    const game = duel(member('meganium', 'overgrow', 'meganiumite', ['solarbeam']), SNORLAX, [['move solarbeam mega', 'move curse']]);
    expect(game.p2.active[0].hp).toBeLessThan(game.p2.active[0].maxhp);
    expect(game.field.weather).toBe('');
  });

  test('Spicy Spray burns whoever hits its holder', () => {
    const game = duel(member('scovillain', 'chlorophyll', 'scovillainite', ['protect', 'leechseed']), SNORLAX, [['move leechseed mega', 'move bodyslam']]);
    expect(game.p2.active[0].status).toBe('brn');
  });

  test('Special Order raises Special Attack on Mega Evolving, and Eelevate is not hit by Ground moves', () => {
    const order = duel(member('tatsugiri', 'stormdrain', 'tatsugirinite', ['surf']), MILOTIC, [['move surf mega', 'move protect']]);
    expect(order.p1.active[0].boosts.spa).toBe(1);
    const float = duel(member('eelektross', 'levitate', 'eelektrossite', ['thunderbolt']), TEAM[0], [['move thunderbolt mega', 'move earthquake']]);
    expect(float.p1.active[0].hp).toBe(float.p1.active[0].maxhp);
  });
});

test('Battle Bond is only offered on the form it works for, and raises three stats once', () => {
  expect(data.species.greninja.abilities).not.toContain('battlebond');
  const greninja = member('greninjabond', 'battlebond', null, ['surf'], { nature: 'modest', points: { spa: 32, spe: 32 } });
  const charizard = member('charizard', 'blaze', null, ['roost']);
  const game = duel(greninja, charizard, [['move surf', 'move roost'], ['move surf', 'move roost'], ['move surf', 'move roost']]);
  expect(game.p2.pokemon.some(({ fainted }) => fainted)).toBe(true);
  expect(game.p1.active[0].boosts).toMatchObject({ atk: 1, spa: 1, spe: 1 });
});
