import { useState } from 'react';
import BattleScreen from './BattleScreen';
import SelectionScreen from './SelectionScreen';
import { playShared } from '../utils/api';

const NAMES = ['1人目', '2人目'];
const waitingIn = (seats) => [0, 1].filter((seat) => seats[seat].options);

/**
 * A match between two people who hand one device back and forth. Each chooses
 * alone, behind a cover, and then both watch the turn together.
 */
export default function SharedMatch({ data, stage, initialSeats, onEnd, onLeave }) {
  const [seats, setSeats] = useState(initialSeats);
  // covered: hand it over, choosing: that person's turn, watching: both look.
  const [step, setStep] = useState('covered');
  const [queue, setQueue] = useState(waitingIn(initialSeats));
  const [actions, setActions] = useState([]);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [seat] = queue;

  async function choose(action) {
    const given = Object.assign([...actions], { [seat]: action });
    setProblem(null);
    setActions(given);
    if (queue.length > 1 && action.type !== 'forfeit') {
      setQueue(queue.slice(1));
      setStep('covered');
      return;
    }
    setBusy(true);
    try {
      const next = await playShared(seats[0].battleId, given);
      setSeats(next);
      setActions([]);
      setQueue(waitingIn(next));
      setStep('watching');
    } catch (failure) {
      // Whoever's action was turned down chooses again; the other one's is kept.
      setQueue([failure.details?.seat ?? seat]);
      setProblem(failure.message);
      setStep('covered');
    }
    setBusy(false);
  }

  if (step === 'covered') {
    return (
      <main className="handover">
        <p className="handover-turn">{NAMES[seat]}の番</p>
        <h2>{NAMES[seat]}に渡してください</h2>
        <p>{NAMES[1 - seat]}は、選び終わるまで画面を見ないでね。</p>
        {problem && <p className="error-message" role="alert">{problem}</p>}
        <button type="button" className="quick-match" disabled={busy} onClick={() => setStep('choosing')}>{busy ? '通信中…' : `${NAMES[seat]}です。始める`}</button>
        <button type="button" className="result-return" disabled={busy} onClick={onLeave}>対戦をやめる</button>
      </main>
    );
  }

  const watching = step === 'watching';
  const view = seats[watching ? 0 : seat];
  if (!watching && view.options.type === 'select') {
    return <SelectionScreen key={seat} data={data} stage={stage} match={view} label={NAMES[seat]} busy={busy} onDecide={choose} onLeave={onLeave} />;
  }
  return (
    <BattleScreen key={`${view.revision}-${step}-${seat}`} data={data} stage={stage} initialMatch={watching ? view : { ...view, events: [] }}
      shared={{ label: watching ? 'いっしょに見る' : NAMES[seat], onWatched: watching ? () => setStep('covered') : null, onChoose: choose }} onEnd={onEnd} onLeave={onLeave} />
  );
}
