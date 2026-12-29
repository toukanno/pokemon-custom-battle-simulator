// The ids match DIFFICULTIES in src/cpuPlayer.js, which decides how each one plays.
export const DIFFICULTIES = [
  { id: 'easy', label: 'やさしい', description: '相性を考えず、技を気まぐれに選ぶ' },
  { id: 'normal', label: 'ふつう', description: '相性は見るけど、ときどきうっかりする' },
  { id: 'hard', label: 'つよい', description: '毎ターン、いちばん効く技をねらう' },
];

export const INITIAL_DIFFICULTY = 'normal';

export function difficultyJa(id) {
  return DIFFICULTIES.find((difficulty) => difficulty.id === id)?.label ?? '';
}
