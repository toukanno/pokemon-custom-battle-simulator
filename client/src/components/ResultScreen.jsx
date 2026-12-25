export default function ResultScreen({ result, onPlayAgain }) {
  const isWin = result.winner === 'You';

  return (
    <div className="result-screen">
      <h2 className={isWin ? 'win' : 'lose'}>
        {isWin ? '勝利！' : '敗北…'}
      </h2>
      <p style={{ fontSize: '1.2rem', color: 'var(--text-secondary)' }}>
        {isWin ? '相手に勝ちました。' : '相手に負けました。'}
      </p>

      <div className="result-stats">
        <p>ターン数 <strong>{result.turns}</strong></p>
        <p>自分の残り <strong>{result.playerRemaining}</strong></p>
        <p>相手の残り <strong>{result.opponentRemaining}</strong></p>
      </div>

      <button className="play-again-btn" onClick={onPlayAgain}>
        もう一度対戦
      </button>
    </div>
  );
}
