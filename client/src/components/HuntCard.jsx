import { useState } from 'react';
import AdoptButton from './AdoptButton';
import HunterStatus from './HunterStatus';
import PokemonSprite from './PokemonSprite';
import TwoStepButton from './TwoStepButton';
import originals from '../../../src/champions/originals.json';
import { cleanTeam } from '../utils/champions';
import { GOAL, hunterOf } from '../utils/hunt';

const LOOKS = Object.entries(originals.species).map(([id, { ja, sprite }]) => ({ id, ja, sprite }));

/** 捕食モード: starts a run with the shape of one's choice, goes on with it, and holds those that were raised. */
export default function HuntCard({ data, hunt: { run, best, kept }, onStart, onGoOn, onStop, onAdopt, onForget, busy }) {
  const [look, setLook] = useState(LOOKS[0].id);
  // The regulation knows nothing of originals, and what they took can come from any Pokémon.
  const known = Boolean(data.originals);
  const status = (member, size) => {
    // What was stored by an older version of the site may not be there any more.
    const [usable] = known ? cleanTeam(data, [member]) : [];
    return usable ? <HunterStatus data={data} member={usable} size={size} /> : <strong>{member.name}</strong>;
  };
  return (
    <section className="challenge-card hunt-card" aria-label="捕食モード">
      <div>
        <h3>捕食モード{best > 0 && <small>最高{best}連勝</small>}</h3>
        <p>{run ? (run.prey ? `${run.wins}連勝中。倒した相手から、まだ奪っていない。` : run.wins > 0 ? `${run.wins}連勝中。次は${run.wins + 1}戦目。` : '1戦目の途中。')
          : `合計180、技1つの弱い1体を、借りた2匹と育てる。勝つたびに相手の技、特性、タイプ、種族値のどれかを奪い、${GOAL}連勝を目指す。負けたら終わり。`}</p>
      </div>
      {run ? status(hunterOf(run.team), 56) : (
        <div className="look-picker" role="group" aria-label="育てる姿">
          {LOOKS.map(({ id, ja, sprite }) => (
            <button key={id} type="button" aria-pressed={look === id} aria-label={ja} title={ja} disabled={busy} onClick={() => setLook(id)}><PokemonSprite sprite={sprite} size={44} /></button>
          ))}
        </div>
      )}
      <div className="challenge-buttons">
        <button type="button" className={run ? 'quick-match' : 'secondary'} disabled={busy} onClick={run ? onGoOn : () => onStart(look)}>{run ? (run.prey ? '奪いに行く' : '続ける') : 'この姿で始める'}</button>
        {run && <TwoStepButton label="やめる" confirm={run.wins > 0 ? '終えて手元に残す' : '本当にやめる'} disabled={busy} onConfirm={onStop} />}
      </div>
      {kept.length > 0 && (
        <details className="kept-hunters">
          <summary>育てたオリジナル（{kept.length}）</summary>
          <ul>
            {kept.map(({ at, wins, member }) => (
              <li key={at}>
                {status(member, 48)}
                <span className="kept-buttons">
                  <small>{wins >= GOAL ? '制覇！' : `${wins}連勝`}</small>
                  <AdoptButton member={member} disabled={busy} onAdopt={onAdopt} />
                  <TwoStepButton label="消す" confirm="本当に消す" disabled={busy} onConfirm={() => onForget(at)} />
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
