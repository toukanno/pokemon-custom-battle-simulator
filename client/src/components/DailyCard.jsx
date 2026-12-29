import CopyButton from './CopyButton';
import { describeDay, markOf, today, winsInRow } from '../utils/daily';

/** The match of the day: the same teams for everybody, and only the first try counts. */
export default function DailyCard({ days, onPlay, busy }) {
  const date = today();
  const result = days[date];
  const row = winsInRow(days, date);
  return (
    <section className="challenge-card" aria-label="今日の一戦">
      <div>
        <h3>今日の一戦{row > 0 && <small>{row}日連続で勝ち</small>}</h3>
        <p>{result ? `今日は${markOf(result)}（${result.turn}ターン）。何度でも戦えるけど、記録は最初の1回だけ。` : 'みんな同じ6匹で、同じ相手と戦う。毎日0時に変わる。'}</p>
      </div>
      <div className="challenge-buttons">
        <button type="button" className="secondary" disabled={busy} onClick={onPlay}>{result ? 'もう一度' : '戦う'}</button>
        {result && <CopyButton read={() => describeDay(date, result, days)}>結果をコピー</CopyButton>}
      </div>
    </section>
  );
}
