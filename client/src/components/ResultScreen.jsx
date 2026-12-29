import { difficultyJa } from '../utils/difficulty';
import { styleOf } from '../utils/styles';

const RESULTS = {
  player: { title: '勝利！', style: 'win' },
  opponent: { title: '敗北…', style: 'lose' },
  draw: { title: '引き分け', style: 'draw' },
};
const REASONS = {
  forfeit: 'ギブアップしました。',
  playerTime: '持ち時間の7分を使い切りました。',
  matchTime: '対戦が20分に達しました。',
  idle: '2回続けて行動を選ばなかったため、負けになりました。',
};

const faintedCount = (side) => side.team.filter(({ fainted }) => fainted).length;

export default function ResultScreen({ match, onRematch, onReturnToSetup, busy }) {
  const { result, view, difficulty } = match;
  const { picks } = styleOf(match.style);
  const outcome = RESULTS[result.winner];

  return (
    <main className="result-screen">
      <h2 className={outcome.style}>{outcome.title}</h2>
      {REASONS[result.reason] && <p>{REASONS[result.reason]}</p>}
      <div className="result-stats">
        <p>CPUの強さ <strong>{difficultyJa(difficulty)}</strong></p>
        <p>ターン数 <strong>{view.turn}</strong></p>
        <p>自分の残り <strong>{picks - faintedCount(view.player)} 匹</strong></p>
        <p>相手の残り <strong>{picks - faintedCount(view.opponent)} 匹</strong></p>
      </div>
      <button type="button" className="play-again-btn" disabled={busy} onClick={onRematch}>
        {busy ? '対戦を準備中…' : '同じチームでもう一度'}
      </button>
      <button type="button" className="result-return" disabled={busy} onClick={onReturnToSetup}>
        チーム編成に戻る
      </button>
    </main>
  );
}
