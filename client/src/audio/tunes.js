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
  { id: 'cage', ja: '檻があいた' },
  { id: 'prowl', ja: '次の獲物' },
  { id: 'letter', ja: '果たし状' },
  { id: 'luck', ja: '出たとこ勝負' },
  { id: 'streak', ja: '負ける気がしない' },
];
export const AUTO_TUNE = 'auto';

export const isTune = (id) => id === AUTO_TUNE || TUNES.some((tune) => tune.id === id);

// From how many wins on a run sounds different: here a challenge gets its hardest opponents, and a hunt its first monsters.
const STREAK = 5;
const PROWL = 6;

/** The tune of a special kind of match, or null for one that belongs to its place. `won` is how far the run of it has come. */
export function occasionOf({ hunt, challenge, monsters, invite, daily, won = 0 }) {
  if (hunt) return won >= PROWL ? 'prowl' : 'challenge';
  if (challenge) return won >= STREAK ? 'streak' : 'challenge';
  if (monsters) return 'cage';
  if (invite) return 'letter';
  return daily ? 'luck' : null;
}

/** What a battle sounds like when the choice is left open: `tight` is one side's last Pokémon. */
export function tuneFor({ stage, occasion = null, wins = null, tight = false }) {
  // The third game of a series is the end from its first turn on.
  if (wins && wins.player > 0 && wins.opponent > 0) return 'decider';
  if (tight) return 'lastStand';
  return occasion ?? stage;
}
