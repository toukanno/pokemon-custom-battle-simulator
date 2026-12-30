import { useState } from 'react';
import PokemonSprite, { ItemSprite } from './PokemonSprite';
import TypeBadge from './TypeBadge';
import { canJoin, recruit } from '../utils/challenge';
import { difficultyJa } from '../utils/difficulty';
import { infoOf } from '../utils/originals';

function Card({ data, member, pressed, disabled, onClick }) {
  const species = infoOf(data, member);
  return (
    <button type="button" className="recruit" aria-pressed={pressed} disabled={disabled} onClick={onClick}>
      <PokemonSprite sprite={species.sprite} size={56} />
      <span className="pick-text">
        <strong>{species.ja}</strong>
        <span className="type-badges">{species.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
        <small className="pick-item"><ItemSprite item={data.items[member.item]} size={18} />{data.items[member.item]?.ja ?? '持ち物なし'}</small>
        <small>{member.moves.map((id) => data.moves[id].ja).join('・')}</small>
      </span>
    </button>
  );
}

/** Between two matches of a challenge, and at its end. */
export default function ChallengeResult({ data, winner, wins, best, team, beaten, level, busy, onNext, onRestart, onWatch, onReturnToSetup }) {
  const [joining, setJoining] = useState(null);
  const [leaving, setLeaving] = useState(null);
  const lost = winner === 'opponent';

  if (lost) {
    return (
      <main className="result-screen">
        <h2 className="lose">{wins}連勝</h2>
        <p>{wins > 0 && wins >= best ? '自己最高記録！' : `ここまで。最高記録は${best}連勝。`}</p>
        <button type="button" className="play-again-btn" disabled={busy} onClick={onRestart}>{busy ? '準備中…' : '新しい6匹で挑戦する'}</button>
        <button type="button" className="result-return" disabled={busy} onClick={onWatch}>この対戦を見返す</button>
        <button type="button" className="result-return" disabled={busy} onClick={onReturnToSetup}>チーム編成に戻る</button>
      </main>
    );
  }

  const member = beaten[joining];
  const ready = member && leaving !== null;
  return (
    <main className="result-screen challenge-result">
      <h2 className={winner === 'player' ? 'win' : 'draw'}>{winner === 'player' ? `${wins}連勝！` : '引き分け'}</h2>
      <p>{winner === 'player' ? '倒した相手を1匹、仲間と入れ替えられる。' : '記録はそのまま。もう一度挑める。'}次のCPUは「{difficultyJa(level)}」。</p>
      {winner === 'player' && (
        <div className="recruit-sides">
          <section aria-label="仲間にする">
            <h3>仲間にする</h3>
            {beaten.map((entry, index) => <Card key={entry.species} data={data} member={entry} pressed={joining === index} disabled={busy} onClick={() => { setJoining(joining === index ? null : index); setLeaving(null); }} />)}
          </section>
          <section aria-label="入れ替える仲間">
            <h3>入れ替える仲間</h3>
            {team.map((entry, index) => <Card key={entry.species} data={data} member={entry} pressed={leaving === index} disabled={busy || !member || !canJoin(data, team, member, index)} onClick={() => setLeaving(leaving === index ? null : index)} />)}
          </section>
        </div>
      )}
      <button type="button" className="play-again-btn" disabled={busy} onClick={() => onNext(ready ? recruit(data, team, member, leaving) : team)}>
        {busy ? '準備中…' : ready ? '入れ替えて次へ' : 'このまま次へ'}
      </button>
      <button type="button" className="result-return" disabled={busy} onClick={onWatch}>この対戦を見返す</button>
      <button type="button" className="result-return" disabled={busy} onClick={onReturnToSetup}>あとで続ける</button>
    </main>
  );
}
