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
export function opponentTeam({ battleId }) {
  // Names of originals aren't ASCII, which is all that atob gives back as text.
  const bytes = Uint8Array.from(atob(battleId.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)).opponent;
}

/**
 * Adds the items and abilities that a response of the running game shows. They
 * can be gone again by the end, so every moment counts. They can also come from
 * another Pokémon, so only what belongs to the set does.
 */
export function watchGame(series, match) {
  const shown = { ...series.shown };
  opponentTeam(match).forEach((set, index) => {
    for (const { opponent } of [...match.events.map(({ state }) => state).filter(Boolean), match.view]) {
      const member = opponent.team[index];
      if (!member?.seen) continue;
      const before = shown[index] ?? { item: null, ability: null };
      shown[index] = {
        item: before.item ?? ([member.item, member.lostItem].includes(set.item) && set.item ? set.item : null),
        ability: before.ability ?? (member.ability === set.ability ? set.ability : null),
      };
    }
  });
  return { ...series, shown };
}

/** The series after one more game: { wins, team, known: { [place in the team]: { item, ability, moves, tera } } }. */
export function afterGame(series, match) {
  const { wins, known, shown, ...rest } = watchGame(series, match);
  const { result: { winner }, view } = match;
  const team = opponentTeam(match);
  const next = { ...known };
  team.forEach((set, index) => {
    const member = view.opponent.team[index];
    // The end of a game knows who really came out, and what a disguised Pokémon did under another name.
    if (!member?.seen) return;
    const before = known[index] ?? { moves: [] };
    next[index] = {
      item: before.item ?? shown[index].item,
      ability: before.ability ?? shown[index].ability,
      moves: set.moves.filter((id) => before.moves.includes(id) || member.moves.some((move) => (move.id ?? move) === id)),
      tera: before.tera ?? (member.tera && member.tera === set.tera ? set.tera : null),
    };
  });
  return { ...rest, wins: winner === 'draw' ? wins : { ...wins, [winner]: wins[winner] + 1 }, team, known: next };
}
