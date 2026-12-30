// The tunes to choose from for a battle. Those with the id of a place belong to it.
export const TUNES = [
  { id: 'coastal', ja: '追い風' },
  { id: 'snow', ja: '白い息' },
  { id: 'desert', ja: '赤い砂' },
  { id: 'cavern', ja: '石のしずく' },
  { id: 'blossom', ja: '花いかだ' },
  { id: 'rooftop', ja: '屋上のネオン' },
  { id: 'challenge', ja: 'その先へ' },
  { id: 'decider', ja: '最後の一戦' },
  { id: 'battle', ja: 'はじめの一手' },
  { id: 'lastStand', ja: 'がけっぷち' },
];
export const AUTO_TUNE = 'auto';

export const isTune = (id) => id === AUTO_TUNE || TUNES.some((tune) => tune.id === id);

/** What a battle sounds like when the choice is left open: `tight` is one side's last Pokémon. */
export function tuneFor({ stage, challenge = false, wins = null, tight = false }) {
  // The third game of a series is the end from its first turn on.
  if (wins && wins.player > 0 && wins.opponent > 0) return 'decider';
  if (tight) return 'lastStand';
  return challenge ? 'challenge' : stage;
}
