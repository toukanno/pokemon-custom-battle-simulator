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

/** What a Pokémon showed at one moment. Items, abilities and moves can change hands, so only what belongs to its set counts. */
const learn = (known, set, member) => ({
  item: known.item ?? ([member.item, member.lostItem].includes(set.item) && set.item ? set.item : null),
  ability: known.ability ?? (member.ability === set.ability ? set.ability : null),
  moves: set.moves.filter((id) => known.moves.includes(id) || member.moves.some((move) => (move.id ?? move) === id)),
  tera: known.tera ?? (member.tera && member.tera === set.tera ? set.tera : null),
});

/** Adds what a response of the running game shows. An item can be gone again by the end, so every moment counts. */
export function watchGame(series, match) {
  const current = { ...(series.current ?? series.known) };
  opponentTeam(match).forEach((set, index) => {
    for (const { opponent } of [...match.events.map(({ state }) => state).filter(Boolean), match.view]) {
      const member = opponent.team[index];
      if (member?.seen) current[index] = learn(current[index] ?? { item: null, ability: null, moves: [], tera: null }, set, member);
    }
  });
  return { ...series, current };
}

/** The series after one more game: { wins, team, known: { [place in the team]: { item, ability, moves, tera } } }. */
export function afterGame(series, match) {
  const { wins, current, ...rest } = watchGame(series, match);
  const { winner } = match.result;
  return { ...rest, wins: winner === 'draw' ? wins : { ...wins, [winner]: wins[winner] + 1 }, team: opponentTeam(match), known: current };
}
