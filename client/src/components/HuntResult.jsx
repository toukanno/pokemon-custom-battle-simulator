import { useState } from 'react';
import AdoptButton from './AdoptButton';
import { StatBars } from './BaseStats';
import HunterStatus from './HunterStatus';
import PokemonSprite from './PokemonSprite';
import { STATS } from '../utils/champions';
import { GOAL, GROWTH, SHARE, hunterOf, spoils } from '../utils/hunt';
import { typeJa } from '../utils/ja';
import { infoOf } from '../utils/originals';

const KINDS = { stat: '種族値', move: '技', ability: '特性', type: 'タイプ' };

function describe(data, { kind, id, gain }) {
  if (kind === 'stat') return { name: `${STATS[id].label} +${gain}`, note: `一番高い種族値の${SHARE * 10}割` };
  if (kind === 'ability') return { name: data.abilities[id], note: data.abilityNotes[id] };
  if (kind === 'type') return { name: typeJa(id), note: '自分のタイプになる' };
  const { ja, type, category, power, accuracy } = data.moves[id];
  return { name: ja, note: `${typeJa(type)}・${{ physical: '物理', special: '特殊', status: '変化' }[category]}${power ? `・威力${power}` : ''}${accuracy ? `・命中${accuracy}` : ''}` };
}

const nameOf = (data, kind, id) => (kind === 'type' ? typeJa(id) : data.moves[id].ja);

/** Between two matches of 捕食モード, and at its end. */
export default function HuntResult({ data, run, end, best, busy, onTake, onRetry, onAdopt, onWatch, onReturnToSetup }) {
  const [from, setFrom] = useState(0);
  const [chosen, setChosen] = useState(null);
  const [dropped, setDropped] = useState(null);
  const others = (
    <>
      {onWatch && <button type="button" className="result-return" disabled={busy} onClick={onWatch}>この対戦を見返す</button>}
      <button type="button" className="result-return" disabled={busy} onClick={onReturnToSetup}>{end ? '対戦の準備に戻る' : 'あとで続ける'}</button>
    </>
  );

  if (end) {
    const { wins, member } = end;
    return (
      <main className="result-screen challenge-result">
        <h2 className={wins >= GOAL ? 'win' : 'lose'}>{wins >= GOAL ? `${GOAL}連勝、制覇！` : `${wins}連勝`}</h2>
        <p>{wins === 0 ? '育つ前に負けた。もう一度、開始画面から始められる。' : `${wins < GOAL && wins >= best ? '自己最高記録！' : ''}育てた1体は手元に残る。ふだんの対戦でも使える。`}</p>
        {wins > 0 && (
          <section className="hunt-hunter"><HunterStatus data={data} member={member} size={96} /></section>
        )}
        {wins > 0 && <AdoptButton className="play-again-btn" member={member} disabled={busy} onAdopt={onAdopt} />}
        {others}
      </main>
    );
  }

  const hunter = hunterOf(run.team);
  if (!run.prey) {
    return (
      <main className="result-screen">
        <h2 className="draw">引き分け</h2>
        <p>記録はそのまま。もう一度挑める。</p>
        <button type="button" className="play-again-btn" disabled={busy} onClick={onRetry}>{busy ? '準備中…' : 'もう一度'}</button>
        {others}
      </main>
    );
  }

  const list = run.prey.map((prey) => spoils(data, hunter, prey));
  const nothing = list.every((entries) => entries.length === 0);
  const spoil = chosen === null ? null : list[from][chosen];
  const ready = spoil && (spoil.drop.length === 0 || dropped !== null);
  const after = ready ? spoil.take(dropped ?? undefined) : null;
  const choose = (index) => { setChosen(chosen === index ? null : index); setDropped(null); };
  const last = run.wins >= GOAL;
  return (
    <main className="result-screen challenge-result hunt-result">
      <h2 className="win">{run.wins}連勝！</h2>
      <p>倒した相手から、1つだけ奪える。勝った分、全部の種族値も{GROWTH}ずつ上がった。</p>
      <div className="recruit-sides">
        <section aria-label="奪うもの">
          <h3>何を奪う？</h3>
          <div className="prey-tabs" role="group" aria-label="奪う相手">
            {run.prey.map((prey, index) => {
              const { ja, sprite } = infoOf(data, prey);
              return (
                <button key={prey.species} type="button" aria-pressed={from === index} disabled={busy} onClick={() => { setFrom(index); setChosen(null); setDropped(null); }}>
                  <PokemonSprite sprite={sprite} size={52} /><span>{ja}</span>
                </button>
              );
            })}
          </div>
          <ul className="spoils">
            {list[from].map((entry, index) => {
              const { name, note } = describe(data, entry);
              return (
                <li key={`${entry.kind}-${entry.id}`}>
                  <button type="button" aria-pressed={chosen === index} disabled={busy} onClick={() => choose(index)}>
                    <small>{KINDS[entry.kind]}</small><strong>{name}</strong><span>{note}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {spoil?.drop.length > 0 && (
            <div className="spoil-drop" role="group" aria-label="代わりに捨てるもの">
              <p>代わりに捨てる{KINDS[spoil.kind]}</p>
              {spoil.drop.map((id) => <button key={id} type="button" aria-pressed={dropped === id} disabled={busy} onClick={() => setDropped(id)}>{nameOf(data, spoil.kind, id)}</button>)}
            </div>
          )}
        </section>
        <section aria-label="育てている1体">
          <h3>{after ? '奪ったあと' : '今の姿'}</h3>
          <HunterStatus data={data} member={after ?? hunter} />
          <StatBars title="種族値" stats={(after ?? hunter).baseStats} before={after ? hunter.baseStats : null} />
        </section>
      </div>
      <button type="button" className="play-again-btn" disabled={busy || !(ready || nothing)} onClick={() => onTake(after ?? hunter)}>
        {busy ? '準備中…' : nothing ? '次へ' : !spoil ? '奪うものを選ぶ' : !ready ? `捨てる${KINDS[spoil.kind]}を選ぶ` : last ? '奪って完成させる' : `奪って${run.wins + 1}戦目へ`}
      </button>
      {others}
    </main>
  );
}
