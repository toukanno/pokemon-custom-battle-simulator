import { useEffect, useRef, useState } from 'react';
import PokemonSprite from './PokemonSprite';
import { fetchTrials } from '../utils/api';
import { infoOf } from '../utils/originals';
import { summarize } from '../utils/trials';

const ROUND = 100;
const BATCH = 20;
const percent = (share) => `${Math.round(share * 100)}%`;

/** Lets the CPU play the team many times, to see how it does and what it struggles with. */
export default function TeamTrial({ data, team, pool, style, without, min, onWatch, busy }) {
  const [games, setGames] = useState([]);
  const [goal, setGoal] = useState(null);
  const [error, setError] = useState(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  async function play() {
    const target = games.length + ROUND;
    setGoal(target);
    setError(null);
    try {
      for (let left = ROUND; left > 0 && alive.current; left -= BATCH) {
        const played = await fetchTrials(team, { pool, style, without, games: BATCH });
        if (alive.current) setGames((list) => [...list, ...played]);
      }
    } catch (failure) {
      if (alive.current) setError(failure.message);
    }
    if (alive.current) setGoal(null);
  }

  const [fetching, setFetching] = useState(false);
  /** Shows a game that the CPU plays with the team. */
  async function watch() {
    setFetching(true);
    setError(null);
    try {
      const [game] = await fetchTrials(team, { pool, style, without, games: 1 });
      if (alive.current) onWatch({ battleId: game.battleId, pool, style, team, stage: null, cpuTeam: null }, { auto: true });
    } catch (failure) {
      if (alive.current) setError(failure.message);
    }
    if (alive.current) setFetching(false);
  }

  const running = goal !== null;
  const result = games.length > 0 && summarize(games, team.length);
  const losses = games.filter(({ battleId }) => battleId).slice(0, 3);
  return (
    <details className="team-text team-trial">
      <summary>このチームを{ROUND}戦テスト</summary>
      <p>CPU「つよい」がこのチームを使い、毎回ちがう相手と戦います。人が使ったときの勝率とは変わるので、組みかえたときの比べっこに使ってください。</p>
      <div className="team-text-buttons">
        <button type="button" disabled={busy || running || team.length < min} onClick={play}>
          {running ? `対戦中 ${games.length}/${goal}` : team.length < min ? `あと${min - team.length}匹で試せます` : games.length > 0 ? `さらに${ROUND}戦` : `${ROUND}戦する`}
        </button>
        <button type="button" disabled={busy || running || fetching || team.length < min} onClick={watch}>CPUにまかせて観戦</button>
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      {result && (
        <div className="trial-result" aria-busy={running}>
          <p className="trial-share"><strong>{percent(result.share)}</strong> {result.games}戦{result.wins}勝<small>誤差を入れると{percent(result.low)}〜{percent(result.high)}</small></p>
          <h4>選ばれた回数と勝率</h4>
          <ul>
            {result.members.map(({ index, picked, wins }) => (
              <li key={index}>
                <PokemonSprite sprite={data.species[team[index].species].sprite} size={36} />
                <span>{infoOf(data, team[index]).ja}</span>
                <span className="trial-bar"><i style={{ width: percent(picked / result.games) }} /></span>
                <small>{picked}回・{picked ? percent(wins / picked) : '−'}</small>
              </li>
            ))}
          </ul>
          <h4>負けが多い相手</h4>
          {result.hard.length > 0 ? (
            <ul>
              {result.hard.map(({ species, met, lost }) => (
                <li key={species}><PokemonSprite sprite={data.species[species].sprite} size={36} /><span>{data.species[species].ja}</span><span className="trial-bar lose"><i style={{ width: percent(lost / met) }} /></span><small>{met}回中{lost}敗</small></li>
              ))}
            </ul>
          ) : <p>まだ目立つ相手はいません。</p>}
          {losses.length > 0 && (
            <div className="team-text-buttons">
              {losses.map((game, index) => <button key={game.battleId} type="button" disabled={busy || running} onClick={() => onWatch({ battleId: game.battleId, pool, style, team, stage: null, cpuTeam: null })}>負けた対戦{index + 1}を見る</button>)}
            </div>
          )}
        </div>
      )}
    </details>
  );
}
