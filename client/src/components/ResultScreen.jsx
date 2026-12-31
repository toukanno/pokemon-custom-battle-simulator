import CopyButton from './CopyButton';
import ShareButtons from './ShareButtons';
import { describeDay } from '../utils/daily';
import { difficultyJa } from '../utils/difficulty';
import { describeReply } from '../utils/invite';
import { countOf, seriesWinner } from '../utils/series';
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

export default function ResultScreen({ match, shared = false, daily = null, days = {}, series = null, invite = null, onNextGame, onRematch, onWatch, onReturnToSetup, busy }) {
  const { result, view, difficulty } = match;
  const { picks } = styleOf(match.style);
  const outcome = shared && result.winner !== 'draw' ? { title: `${result.winner === 'player' ? '1人目' : '2人目'}の勝ち！`, style: 'win' } : RESULTS[result.winner];

  const reply = invite && describeReply(invite, { winner: result.winner, turn: view.turn, left: picks - faintedCount(view.player) });
  const goesOn = series && !seriesWinner(series);

  return (
    <main className="result-screen">
      <h2 className={outcome.style}>{outcome.title}</h2>
      {series && <p className="series-count">{seriesWinner(series) ? `二本先取は${countOf(series)}で${seriesWinner(series) === 'player' ? '勝ち！' : '負け。'}` : `二本先取 ${countOf(series)}。先に2勝した方の勝ち。`}</p>}
      {REASONS[result.reason] && <p>{shared ? '相手がギブアップしました。' : REASONS[result.reason]}</p>}
      {match.monsters && <p>バケモノ解禁戦{result.winner === 'player' ? '、制覇！' : ''}</p>}
      <div className="result-stats">
        <p>{shared ? '遊び方' : 'CPUの強さ'} <strong>{shared ? '二人で' : difficultyJa(difficulty)}</strong></p>
        <p>ターン数 <strong>{view.turn}</strong></p>
        <p>{shared ? '1人目' : '自分'}の残り <strong>{picks - faintedCount(view.player)} 匹</strong></p>
        <p>{shared ? '2人目' : '相手'}の残り <strong>{picks - faintedCount(view.opponent)} 匹</strong></p>
      </div>
      {daily && days[daily] && (
        <div className="result-daily">
          <p>今日の一戦の記録：{describeDay(daily, days[daily], days).split('\n')[0].replace('今日の一戦 ', '')}</p>
          <CopyButton read={() => describeDay(daily, days[daily], days)}>結果をコピー</CopyButton>
        </div>
      )}
      {reply && (
        <section className="result-reply" aria-label="挑戦状の返事">
          <p>{reply}</p>
          <ShareButtons text={reply} copyLabel="結果をコピーして返す" />
        </section>
      )}
      <button type="button" className="play-again-btn" disabled={busy} onClick={goesOn ? onNextGame : onRematch}>
        {busy ? '対戦を準備中…' : goesOn ? '次の試合へ' : '同じチームでもう一度'}
      </button>
      <button type="button" className="result-return" disabled={busy} onClick={onWatch}>この対戦を見返す</button>
      <button type="button" className="result-return" disabled={busy} onClick={onReturnToSetup}>
        チーム編成に戻る
      </button>
    </main>
  );
}
