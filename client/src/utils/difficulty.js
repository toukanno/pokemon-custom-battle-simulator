// The ids match DIFFICULTIES in src/champions/cpu.js, which decides how each one plays.
export const DIFFICULTIES = [
  { id: 'easy', label: 'やさしい', description: '相性を考えず、選出も技も気まぐれ' },
  { id: 'normal', label: 'ふつう', description: '相性は見るけど、ときどきうっかりする' },
  { id: 'hard', label: 'つよい', description: '選出から交代まで、毎回よく考える' },
];

export const INITIAL_DIFFICULTY = 'normal';

export function difficultyJa(id) {
  return DIFFICULTIES.find((difficulty) => difficulty.id === id)?.label ?? '';
}
