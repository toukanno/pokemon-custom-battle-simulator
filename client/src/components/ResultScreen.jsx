import { difficultyJa } from '../utils/difficulty';

const RESULTS = {
  player1: { title: '勝利！', style: 'win' },
  player2: { title: '敗北…', style: 'lose' },
  draw: { title: '引き分け', style: 'draw' },
};

export default function ResultScreen({ result, difficulty, onRematch, onReturnToSetup, loadingMatch }) {
  const outcome = RESULTS[result.winner];

  return (
    <main className="result-screen">
      <h2 className={outcome.style}>{outcome.title}</h2>
      <div className="result-stats">
        <p>CPUの強さ <strong>{difficultyJa(difficulty)}</strong></p>
        <p>ターン数 <strong>{result.turns}</strong></p>
        <p>自分の残り <strong>{result.playerRemaining} 体</strong></p>
        <p>相手の残り <strong>{result.opponentRemaining} 体</strong></p>
      </div>
      <button type="button" className="play-again-btn" disabled={loadingMatch} onClick={onRematch}>
        {loadingMatch ? '対戦を準備中…' : '同じチームで再戦'}
      </button>
      <button type="button" className="result-return" disabled={loadingMatch} onClick={onReturnToSetup}>
        チーム編成に戻る
      </button>
    </main>
  );
}
