const { startMatch, playTurn } = require('../../src/champions/match');
const { TEAM, member, begin, act } = require('./helpers');

// What the hint takes for granted: the better attack and Speed, or HP for a slow one.
const quick = (species, ability, moves, stat) => member(species, ability, null, moves, { nature: 'jolly', points: { [stat]: 32, spe: 32, hp: 2 } });

test.each([
  ['garchomp', 'roughskin', 'earthquake', 'tyranitar', 'sandstream', 'atk'],
  ['garchomp', 'roughskin', 'dragonclaw', 'gengar', 'cursedbody', 'spa'],
  ['charizard', 'blaze', 'flamethrower', 'lucario', 'innerfocus', 'spa'],
  ['gengar', 'cursedbody', 'shadowball', 'milotic', 'marvelscale', 'spa'],
])('%s with %s and %s hits %s for what the hint says', (species, ability, move, target, targetAbility, stat) => {
  const team = [quick(species, ability, [move], 'atk'), ...TEAM.filter((entry) => entry.species !== species).slice(3)];
  const passive = [quick(target, targetAbility, ['protect'], stat)].map((entry) => ({ ...entry, moves: ['rest'] }));
  const opponentTeam = [...passive, member('snorlax', 'thickfat', null, ['curse']), member('dragonite', 'innerfocus', null, ['roost'])];
  // The CPU is let loose until the wanted one leads.
  for (let seed = 0; seed < 40; seed += 1) {
    let match = startMatch({ team, opponentTeam, difficulty: 'easy' });
    match = playTurn({ battleId: match.battleId, action: { type: 'select', order: [0, 1, 2], ms: 0 } });
    if (match.view.opponent.active !== 0) continue;
    const { damage: [least, most] } = match.options.moves[0];
    expect(most).toBeGreaterThan(least);
    const { events } = act(match, { type: 'move', move });
    const critical = events.some(({ type }) => type === 'critical');
    const hit = events.find(({ type, side, indirect }) => type === 'damage' && side === 'opponent' && !indirect);
    if (critical || !hit) continue;
    const dealt = 100 - hit.state.opponent.team[0].hp;
    expect(dealt).toBeGreaterThanOrEqual(Math.min(100, least) - 2);
    expect(dealt).toBeLessThanOrEqual(Math.min(100, most) + 2);
    return;
  }
  throw new Error('The wanted Pokémon never led.');
});

test('the hint shows nothing that has not been seen', () => {
  const bulky = [member('snorlax', 'thickfat', null, ['curse'], { points: { def: 32 } }), member('milotic', 'marvelscale', null, ['recover']), member('dragonite', 'innerfocus', null, ['roost'])];
  const frail = bulky.map((entry) => ({ ...entry, points: {} }));
  const hints = [bulky, frail].map((opponentTeam) => begin({ opponentTeam }).options.moves.map(({ damage }) => damage));
  expect(hints[0]).toEqual(hints[1]);
  expect(hints[0].some(Boolean)).toBe(true);
});
