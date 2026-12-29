const scenes = require('../../src/champions/scenes.json');
const { encode, playTurn, reviewMatch } = require('../../src/champions/match');

test('every scene of the quiz can be opened, and each of its answers can be played', () => {
  expect(scenes.length).toBeGreaterThan(0);
  for (const { match, answers } of scenes) {
    const scene = reviewMatch({ battleId: encode(match), step: match.turns.length });
    expect(scene.options.type).toBe('move');
    expect(answers.length).toBeGreaterThanOrEqual(4);
    expect(answers[0].share - answers[1].share).toBeGreaterThanOrEqual(20);
    for (const { share, ...action } of answers) {
      expect(share).toBeGreaterThanOrEqual(0);
      expect(playTurn({ battleId: scene.battleId, action: { ...action, ms: 0 } }, () => 0.5).revision).toBe(match.turns.length + 1);
    }
  }
});

test('no choice is missing from the answers', () => {
  for (const { match, answers } of scenes) {
    const { options } = reviewMatch({ battleId: encode(match), step: match.turns.length });
    const moves = options.moves.filter(({ disabled }) => !disabled).length;
    expect(answers).toHaveLength(moves * (options.canMega ? 2 : 1) + options.switches.length);
  }
});

test('each best choice comes with a game that it wins', () => {
  for (const { match, answers: [best], line } of scenes) {
    const won = { ...match, turns: [...match.turns, ...line] };
    expect(reviewMatch({ battleId: encode(won), step: won.turns.length }).result).toMatchObject({ winner: 'player' });
    const [side, choice] = line[0].choices[0];
    expect(side).toBe('p1');
    expect(choice.startsWith(best.type)).toBe(true);
    if (best.move) expect(choice).toContain(best.move);
  }
});
