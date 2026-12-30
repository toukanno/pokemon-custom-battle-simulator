import { useCallback, useEffect, useState } from 'react';
import BattleScreen from './BattleScreen';
import { fetchReview } from '../utils/api';
import { findMember } from '../utils/champions';
import { STAGES } from '../utils/stages';

const encode = (match) => btoa(JSON.stringify(match)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const isSame = (a, b) => a.type === b.type && a.move === b.move && a.index === b.index && Boolean(a.mega) === Boolean(b.mega);

/** One scene of a match: choose, then see how often each choice wins from there. */
export default function QuizScreen({ data, scenes, answers, onAnswer, onWatch, onPlay, busy, onLeave }) {
  // Starts at the first one that hasn't been answered yet.
  const [number, setNumber] = useState(() => Math.max(0, scenes.findIndex((_, index) => answers[index] === undefined)));
  const [scene, setScene] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [error, setError] = useState(null);
  const { match, answers: ranked, line } = scenes[number];
  const stage = STAGES[number % STAGES.length].id;

  const load = useCallback(() => {
    let current = true;
    fetchReview(encode(match), match.turns.length)
      .then((response) => { if (current) setScene({ ...response, events: [] }); }, (failure) => { if (current) setError(failure.message); });
    return () => { current = false; };
  }, [match]);
  useEffect(load, [load]);

  function choose(action) {
    if (action.type === 'forfeit') {
      onLeave();
      return;
    }
    setChosen(action);
    onAnswer(number, isSame(action, ranked[0]));
  }

  function next() {
    setScene(null);
    setChosen(null);
    setNumber((number + 1) % scenes.length);
  }

  if (!scene) {
    return (
      <main className="handover">
        {error ? <p className="error-message" role="alert">{error}</p> : <p role="status">問題を用意しています…</p>}
        {error && <button type="button" className="quick-match" onClick={() => { setError(null); load(); }}>もう一度</button>}
        <button type="button" className="result-return" onClick={onLeave}>やめる</button>
      </main>
    );
  }
  if (!chosen) {
    return <BattleScreen key={number} data={data} stage={stage} initialMatch={scene} shared={{ label: `第${number + 1}問 一番勝てる手は？`, onWatched: null, onChoose: choose }} onLeave={onLeave} />;
  }

  const name = (action) => (action.type === 'switch' ? `${findMember(scene.view.player, action.index).ja}に交代` : `${action.mega ? 'メガシンカして' : ''}${data.moves[action.move]?.ja ?? action.move}`);
  const place = ranked.findIndex((entry) => isSame(entry, chosen));
  const right = place === 0;
  return (
    <main className="result-screen quiz-result">
      <h2 className={right ? 'win' : 'lose'}>{right ? '正解！' : '惜しい…'}</h2>
      <p>{right ? 'これが一番勝てる手。' : `一番勝てるのは「${name(ranked[0])}」。`}数は、この場面からCPU同士で60回ずつ続けたときの勝率。</p>
      <ol className="quiz-answers">
        {ranked.map((entry, index) => (
          <li key={index} className={index === place ? 'chosen' : ''}>
            <span>{name(entry)}{index === place && <small>選んだ手</small>}</span>
            <span className="trial-bar"><i style={{ width: `${entry.share}%` }} /></span>
            <b>{entry.share}%</b>
          </li>
        ))}
      </ol>
      <button type="button" className="play-again-btn" onClick={next}>次の問題</button>
      <button type="button" className="result-return" disabled={busy} onClick={() => onWatch({ battleId: encode({ ...match, turns: [...match.turns, ...line] }), pool: scene.pool, style: scene.style, team: match.player, stage, cpuTeam: null }, match.turns.length + 1)}>正解の手から勝つまでを見る</button>
      <button type="button" className="result-return" onClick={() => onPlay(scene, match.player, stage)}>この場面から戦ってみる</button>
      <button type="button" className="result-return" onClick={onLeave}>終わる</button>
    </main>
  );
}
