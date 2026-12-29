// The places a match can be shown in. They change the looks only. All but the
// first are drawn by scripts/draw_arenas.py.
export const STAGES = [
  { id: 'coastal', ja: '海風アリーナ' },
  { id: 'snow', ja: '雪明かりの峠' },
  { id: 'desert', ja: '夕焼けの荒野' },
  { id: 'cavern', ja: '水晶の洞窟', dark: true },
  { id: 'blossom', ja: '花あかりの川辺' },
  { id: 'rooftop', ja: '月夜の屋上', dark: true },
];
export const RANDOM_STAGE = 'random';

export const stageOf = (id) => STAGES.find((stage) => stage.id === id) ?? STAGES[0];
export const stageImage = (id) => `/battle/${stageOf(id).id}-arena.webp`;

/** Where the next match takes place: the chosen one, or any but the last if that is left open. */
export function drawStage(choice, last, random = Math.random) {
  if (choice !== RANDOM_STAGE) return stageOf(choice).id;
  const others = STAGES.filter(({ id }) => id !== last);
  return others[Math.floor(random() * others.length)].id;
}

/** The place of a day's match, the same for everybody. */
export const stageOfDay = (date) => STAGES[Math.floor(Date.parse(date) / 86_400_000) % STAGES.length].id;
