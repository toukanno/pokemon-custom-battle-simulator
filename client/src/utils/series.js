// Two wins decide a series. Both sides keep their six Pokémon and choose anew
// before each game, and what was seen of the other team stays known.

export const LENGTHS = [
  { id: 'single', label: '1戦', description: '1回の対戦で決める' },
  { id: 'series', label: '二本先取', description: '同じ相手と戦い、先に2勝した方の勝ち。見えた技や持ち物は次の試合でも確かめられる' },
];
export const NEEDED = 2;

export const newSeries = () => ({ wins: { player: 0, opponent: 0 }, known: {} });
export const seriesWinner = ({ wins }) => ['player', 'opponent'].find((side) => wins[side] >= NEEDED) ?? null;
export const countOf = ({ wins }) => `${wins.player}勝${wins.opponent}敗`;

/** The team the opponent of a finished match plays with, in its order. */
export const opponentTeam = ({ battleId }) => JSON.parse(atob(battleId.replaceAll('-', '+').replaceAll('_', '/'))).opponent;

/** The series after one more game: { wins, team, known: { [place in the team]: { item, ability, moves, tera } } }. */
export function afterGame({ wins, known, ...rest }, match) {
  const { result, view } = match;
  const next = { ...known };
  const team = opponentTeam(match);
  team.forEach((set, index) => {
    const member = view.opponent.team[index];
    if (!member?.seen) return;
    const before = known[index] ?? { moves: [] };
    // An ability or item can change hands during a match. Only what belongs to the set counts.
    next[index] = {
      item: before.item ?? ([member.item, member.lostItem].includes(set.item) && set.item ? set.item : null),
      ability: before.ability ?? (member.ability === set.ability ? set.ability : null),
      moves: set.moves.filter((id) => before.moves.includes(id) || member.moves.some((move) => (move.id ?? move) === id)),
      tera: before.tera ?? (member.tera ? set.teraType ?? null : null),
    };
  });
  return { ...rest, wins: result.winner === 'draw' ? wins : { ...wins, [result.winner]: wins[result.winner] + 1 }, team, known: next };
}
