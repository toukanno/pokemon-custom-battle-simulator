const { startDaily } = require('../../src/champions/daily');
const { decode } = require('../../src/champions/match');

const at = (time) => startDaily({}, Date.parse(time));

test('everybody gets the same match on the same day in Japan', () => {
  const morning = at('2026-12-30T00:00:01+09:00');
  const night = at('2026-12-30T23:59:59+09:00');
  expect(morning.date).toBe('2026-12-30');
  expect(night).toEqual(morning);
  expect(decode(morning.match.battleId).difficulty).toBe('hard');
  expect(morning.team).toHaveLength(6);
});

test('the next day has another one', () => {
  const [one, two] = [at('2026-12-30T12:00:00+09:00'), at('2026-12-31T00:00:00+09:00')];
  expect(two.date).toBe('2026-12-31');
  expect(two.match.battleId).not.toBe(one.match.battleId);
  expect(two.team.map(({ species }) => species)).not.toEqual(one.team.map(({ species }) => species));
});
