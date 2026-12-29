import { useState } from 'react';
import PokemonSprite from './PokemonSprite';
import TypeBadge from './TypeBadge';
import { diagnose, speedLine } from '../utils/diagnosis';

/** What the team as a whole is weak to, what it can't hit hard, and whom it outruns. */
export default function TeamDiagnosis({ data, team }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="team-text diagnosis" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>チーム診断と素早さくらべ</summary>
      {open && (team.length === 0 ? <p>チームにポケモンを入れると見られます。</p> : <Findings data={data} team={team} />)}
    </details>
  );
}

function Findings({ data, team }) {
  const [scarf, setScarf] = useState(false);
  const [tailwind, setTailwind] = useState(false);
  const { defence, unanswered, quick } = diagnose(data, team);
  const risky = defence.filter((entry) => entry.risky);
  return (
    <>
      <h4>受けると苦しいタイプ</h4>
      <p>{risky.length > 0 ? `${risky.length}タイプは、弱点を突かれる仲間が多く、受けられる仲間が少ない。` : '大きなかたよりはなし。'}数はメガシンカ前のタイプと特性で数えたもの。</p>
      <ul className="type-table">
        {defence.map(({ type, weak, strong, risky: warn }) => (
          <li key={type} className={warn ? 'risky' : ''}><TypeBadge type={type} /><small>弱い{weak}・強い{strong}</small></li>
        ))}
      </ul>
      <h4>ばつぐんを取れないタイプ</h4>
      {unanswered.length > 0 ? <div className="type-badges">{unanswered.map((type) => <TypeBadge key={type} type={type} />)}</div> : <p>どのタイプにも、ばつぐんの技がある。</p>}
      <h4>先に動ける攻撃技</h4>
      <p>{quick.length > 0 ? quick.map(({ ja, move }) => `${ja}の${move}`).join('、') : 'なし。素早さで負けると、残りHPの少ない相手も先に動かれる。'}</p>
      <h4>素早さくらべ</h4>
      <p>よく使われる40匹が最速（素早さに最大まで振り、性格も素早さが上がるもの）のときとの順番。</p>
      <div className="speed-switches">
        <label className="filter-check"><input type="checkbox" checked={scarf} onChange={({ target }) => setScarf(target.checked)} />相手がこだわりスカーフ</label>
        <label className="filter-check"><input type="checkbox" checked={tailwind} onChange={({ target }) => setTailwind(target.checked)} />自分においかぜ</label>
      </div>
      <ol className="speed-line">
        {speedLine(data, team, { scarf, tailwind }).map(({ id, own, ja, sprite, speed, scarf: held }) => (
          <li key={`${id}${own ? '-own' : ''}`} className={own ? 'own' : ''}><b>{speed}</b><PokemonSprite sprite={sprite} size={30} /><span>{ja}{held && '（スカーフ）'}</span></li>
        ))}
      </ol>
    </>
  );
}
