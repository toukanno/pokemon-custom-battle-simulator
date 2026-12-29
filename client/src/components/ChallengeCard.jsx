import PokemonSprite from './PokemonSprite';
import TwoStepButton from './TwoStepButton';

/** Starts a run of matches with a borrowed team, or goes on with it. */
export default function ChallengeCard({ data, challenge: { run, best }, onStart, onGoOn, onStop, busy }) {
  return (
    <section className="challenge-card" aria-label="勝ち抜きチャレンジ">
      <div>
        <h3>勝ち抜きチャレンジ{best > 0 && <small>最高{best}連勝</small>}</h3>
        <p>{run ? (run.wins > 0 ? `${run.wins}連勝中。次は${run.wins + 1}戦目。` : '1戦目の途中。') : '借りた6匹でどこまで勝ち続けられるか。勝つたびに、倒した相手を1匹仲間にできる。'}</p>
      </div>
      {run && <div className="challenge-team">{run.team.map(({ species }) => data.species[species] && <PokemonSprite key={species} sprite={data.species[species].sprite} size={36} />)}</div>}
      <div className="challenge-buttons">
        <button type="button" className={run ? 'quick-match' : 'secondary'} disabled={busy} onClick={run ? onGoOn : onStart}>{run ? '続ける' : '挑戦する'}</button>
        {run && <TwoStepButton label="やめる" confirm="本当にやめる" disabled={busy} onConfirm={onStop} />}
      </div>
    </section>
  );
}
