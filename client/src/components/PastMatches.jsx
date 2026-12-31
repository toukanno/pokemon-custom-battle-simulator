import PokemonSprite from './PokemonSprite';
import { difficultyJa } from '../utils/difficulty';
import { styleOf } from '../utils/styles';

const RESULTS = { player: ['勝ち', 'win'], opponent: ['負け', 'lose'], draw: ['引き分け', 'draw'] };
const when = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** The matches of late, each of which can be watched again. */
export default function PastMatches({ matches, onOpen, busy }) {
  if (matches.length === 0) return null;
  return (
    <details className="team-text past-matches">
      <summary>対戦の記録（{matches.length}）</summary>
      <ul>
        {matches.map((entry) => {
          const [label, tone] = entry.shared && entry.result.winner !== 'draw' ? [`${entry.result.winner === 'player' ? '1人目' : '2人目'}の勝ち`, 'win'] : RESULTS[entry.result.winner];
          return (
            <li key={entry.battleId}>
              <span className={`past-result ${tone}`}>{label}</span>
              <span className="past-text">
                <small>{when.format(entry.at)}・{styleOf(entry.style).label}・{entry.turn}ターン・{entry.shared ? '二人で' : entry.daily ? '今日の一戦' : entry.invite ? '挑戦状' : entry.hunt ? '捕食モード' : entry.challenge ? '勝ち抜き' : entry.series ? '二本先取' : `CPU ${difficultyJa(entry.difficulty)}`}</small>
                <span className="past-teams">
                  {entry.players.map((sprite, index) => <PokemonSprite key={index} sprite={sprite} size={32} />)}
                  <i>vs</i>
                  {entry.opponents.map((sprite, index) => <PokemonSprite key={index} sprite={sprite} size={32} />)}
                </span>
              </span>
              <button type="button" className="secondary" disabled={busy} onClick={() => onOpen(entry)}>見返す</button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
