const DAY = 24 * 60 * 60_000;
const JAPAN = 9 * 60 * 60_000;

export const today = (now = Date.now()) => new Date(now + JAPAN).toISOString().slice(0, 10);
const before = (date) => new Date(Date.parse(date) - DAY).toISOString().slice(0, 10);
const MARKS = { player: '○', opponent: '×', draw: '△' };
export const markOf = ({ winner }) => MARKS[winner];

/** For how many days in a row the match of the day was won, today's included once it is played. */
export function winsInRow(days, date) {
  let count = 0;
  for (let day = days[date] ? date : before(date); days[day]?.winner === 'player'; day = before(day)) count += 1;
  return count;
}

/** One line to send to a friend. */
export function describeDay(date, { winner, turn, left }, days) {
  const [, month, day] = date.split('-').map(Number);
  const outcome = { player: `${turn}ターンで勝ち、残り${left}匹`, opponent: `${turn}ターンで負け`, draw: `${turn}ターンで引き分け` }[winner];
  const row = winsInRow(days, date);
  return `今日の一戦 ${month}/${day} ${MARKS[winner]} ${outcome}${row > 1 ? `（${row}日連続）` : ''}\nhttps://pokemon-custom-battle-simulator.vercel.app`;
}
