/** Adds up what the CPU's games with a team came to. */
export function summarize(games, size) {
  const wins = games.filter(({ winner }) => winner === 'player').length;
  const members = Array.from({ length: size }, (_, index) => {
    const played = games.filter(({ picks }) => picks.includes(index));
    return { index, picked: played.length, wins: played.filter(({ winner }) => winner === 'player').length };
  });
  const foes = new Map();
  for (const { opponents, winner } of games) {
    for (const species of opponents) {
      const entry = foes.get(species) ?? { species, met: 0, lost: 0 };
      foes.set(species, { ...entry, met: entry.met + 1, lost: entry.lost + (winner === 'opponent' ? 1 : 0) });
    }
  }
  const [low, high] = interval(wins, games.length);
  // One or two meetings say nothing.
  const hard = [...foes.values()].filter(({ met, lost }) => met >= 3 && lost / met > 0.5).sort((a, b) => b.lost / b.met - a.lost / a.met || b.met - a.met).slice(0, 6);
  return { games: games.length, wins, share: games.length ? wins / games.length : 0, low, high, members, hard };
}

/** Between what the real share of wins most likely lies: the 95% Wilson interval. */
function interval(wins, total) {
  if (!total) return [0, 1];
  const z = 1.96;
  const share = wins / total;
  const centre = share + (z * z) / (2 * total);
  const spread = z * Math.sqrt((share * (1 - share)) / total + (z * z) / (4 * total * total));
  return [(centre - spread) / (1 + (z * z) / total), (centre + spread) / (1 + (z * z) / total)];
}
