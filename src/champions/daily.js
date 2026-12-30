const { startMatch } = require('./match');
const { seeded } = require('./search');
const { createRandomTeam } = require('./team');

const DAY = 24 * 60 * 60_000;
const JAPAN = 9 * 60 * 60_000;

/** Today in Japan, as 2026-12-30. */
const today = (now) => new Date(now + JAPAN).toISOString().slice(0, 10);

/** The match of the day: the same two teams and the same luck for everybody, from midnight in Japan. */
function startDaily(body, now = Date.now()) {
  const date = today(now);
  const random = seeded(Math.floor((now + JAPAN) / DAY) * 7919);
  const [team, opponentTeam] = [createRandomTeam(random, 1.5), createRandomTeam(random, 1.5)];
  const seed = Array.from({ length: 4 }, () => Math.floor(random() * 65536));
  return { date, team, match: startMatch({ team, opponentTeam, difficulty: 'hard' }, random, seed) };
}

module.exports = { startDaily };
