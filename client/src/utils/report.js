import { difficultyJa } from './difficulty.js';
import { POOLS } from './pools.js';
import { styleOf } from './styles.js';

const LINES = 14;

/** What to send when something in a match looks wrong: enough to see the same scene again. */
export function writeReport(match, history) {
  return [
    '【対戦シミュレーターの報告】',
    'おかしいと思った所：',
    '',
    `形式：${styleOf(match.style).label}・${POOLS.find(({ id }) => id === match.pool)?.label ?? ''}・CPU ${difficultyJa(match.difficulty)}`,
    `場面：ターン${match.view.turn}`,
    '直前のログ：',
    ...history.slice(-LINES).map(({ text }) => `・${text}`),
    '',
    `再現用（node scripts/replay.js に渡す）：${match.battleId}`,
  ].join('\n');
}
