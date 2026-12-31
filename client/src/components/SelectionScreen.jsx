import { useEffect, useRef, useState } from 'react';
import BaseStatsButton, { StatTable } from './BaseStats';
import Countdown from './Countdown';
import KnownFoes from './KnownFoes';
import PokemonSprite, { ItemSprite } from './PokemonSprite';
import TypeBadge from './TypeBadge';
import { statRows } from '../utils/baseStats';
import { megaForms } from '../utils/champions';
import { statsText } from '../utils/originals';
import { fetchBackViews } from '../utils/pictures';
import { typeJa } from '../utils/ja';
import { countOf } from '../utils/series';
import { stageImage, stageOf } from '../utils/stages';
import { styleOf } from '../utils/styles';
import useDecisionClock from '../utils/useDecisionClock';

// What the server worked out from types alone: 2 is as good as it gets, -2 as bad.
const MATCHUPS = [
  { from: 1.5, mark: '◎', label: 'とても有利', tone: 'great' }, { from: 0.5, mark: '○', label: '有利', tone: 'good' },
  { from: -0.4, mark: '−', label: '互角', tone: 'even' }, { from: -Infinity, mark: '△', label: '不利', tone: 'bad' },
];
const HINTS = 'champions-hints';

function readHints() {
  try {
    return localStorage.getItem(HINTS) !== 'off';
  } catch {
    return true;
  }
}

export default function SelectionScreen({ data, stage, match, label = null, series = null, busy, error, onDecide, onLeave }) {
  const [order, setOrder] = useState([]);
  const [hints, setHints] = useState(readHints);
  const onExpire = useRef(null);
  const { picks, places } = styleOf(match.style);
  // Two people at one device aren't timed; `label` says whose turn it is.
  const limit = label ? null : match.limits.selection;
  const { used, expired, readTime } = useDecisionClock({ limit, decision: match.battleId, paused: busy, onExpire });
  const countdown = label ? null : <Countdown label="残り" ms={limit - used} ticking />;
  const locked = busy || expired;
  useEffect(() => { onExpire.current = (ms) => onDecide({ type: 'timeout', order, ms }); });
  const { player, opponent } = match.view;

  // The battle shows the team from behind, so those pictures are fetched meanwhile.
  useEffect(() => fetchBackViews(data, match.view.player.team), [data, match.view.player.team]);

  const matchups = hints ? match.options?.matchups : null;

  function changeHints(on) {
    setHints(on);
    try {
      localStorage.setItem(HINTS, on ? 'on' : 'off');
    } catch {
      // Private browsing can refuse storage; it holds for this visit.
    }
  }

  function toggle(index) {
    setOrder((current) => (current.includes(index) ? current.filter((entry) => entry !== index)
      : current.length < picks ? [...current, index] : current));
  }

  return (
    <main className="selection">
      <header className="selection-heading">
        <div>
          <h2>{label && `${label}の`}選出{series && <small className="series-count">二本先取 {countOf(series)}</small>}</h2>
          <p>出す順に{picks}匹選んでください。{places > 1 ? '最初の2匹が先に並びます。' : '1匹目が最初に出ます。'}{data.tera && <span className="pool-mark">全ポケモン</span>}{match.monsters && <span className="pool-mark">バケモノ解禁戦</span>}</p>
          {match.monsters && <p className="monster-warning">相手はオリジナル2体を必ず出してくる。特性は、当たるまで分からない。</p>}
        </div>
        {/* Shown here, the picture is ready when the battle opens. */}
        <span className="selection-stage" style={{ backgroundImage: `url('${stageImage(stage)}')` }}><span>{stageOf(stage).ja}</span></span>
        {countdown}
      </header>

      <div className="selection-sides">
        <section aria-label="相手のチーム">
          <h3>相手のチーム
            <BaseStatsButton className="stats-button" title="種族値">
              <StatTable title="相手" rows={statRows(data, opponent, false)} />
              <StatTable title={label ?? '自分'} rows={statRows(data, player, true)} />
            </BaseStatsButton>
          </h3>
          <ul className="selection-foes">
            {opponent.team.map((member, index) => (
              <li key={index}>
                <PokemonSprite sprite={member.sprite} size={72} />
                <strong>{member.ja}</strong>
                <span className="type-badges">{member.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
                {member.own && <small className="own-stats"><b>オリジナル</b> 種族値 {statsText(member.own.baseStats)}</small>}
              </li>
            ))}
          </ul>
          {series && <KnownFoes data={data} team={opponent.team} known={series.known} />}
        </section>

        <section aria-label="自分のチーム">
          <h3>自分のチーム
            <label className="hint-switch"><input type="checkbox" checked={hints} onChange={({ target }) => changeHints(target.checked)} />相性の目安</label>
          </h3>
          {hints && <p className="hint-about">相手のチームとの相性。見えているタイプと自分の技だけで、このシミュレーターが計算したもの。</p>}
          <ul className="selection-own">
            {player.team.map((member) => {
              const position = order.indexOf(member.index);
              const mega = megaForms(data, member.species).find(({ stone }) => stone === member.item)?.form;
              return (
                <li key={member.index}>
                  <button type="button" aria-pressed={position >= 0} disabled={locked || (position < 0 && order.length === picks)}
                    onClick={() => toggle(member.index)}>
                    <span className="pick-number">{position >= 0 ? position + 1 : ''}<span className="visually-hidden">{position >= 0 ? '番目' : '未選択'}</span></span>
                    <PokemonSprite sprite={member.sprite} size={64} />
                    <span className="pick-text">
                      <strong>{member.ja}</strong>
                      <span className="type-badges">{member.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
                      <small className="pick-item"><ItemSprite item={data.items[member.item]} size={20} />{data.items[member.item]?.ja ?? '持ち物なし'}</small>
                      <small>特性 {data.abilities[member.ability]}{mega && <b className="pick-mega"> → メガシンカ後 {data.abilities[mega.ability]}</b>}</small>
                      {member.teraType && <small>テラスタイプ {typeJa(member.teraType)}</small>}
                      <small>{member.moves.map(({ id }) => data.moves[id].ja).join('・')}</small>
                      {matchups && (
                        <span className="pick-matchups">
                          {opponent.team.map((foe, foeIndex) => {
                            const { mark, label, tone } = MATCHUPS.find(({ from }) => matchups[member.index][foeIndex] >= from);
                            return (
                              <span key={foeIndex} className={tone}>
                                <PokemonSprite sprite={foe.sprite} size={30} />
                                <b aria-hidden="true">{mark}</b><span className="visually-hidden">{foe.ja}に{label}。</span>
                              </span>
                            );
                          })}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <footer className="selection-actions">
        {error && <p className="error-message" role="alert">{error}</p>}
        {countdown}
        <button type="button" className="secondary" disabled={busy} onClick={onLeave}>編成に戻る</button>
        <button type="button" className="secondary" disabled={locked || order.length === 0} onClick={() => setOrder([])}>選び直す</button>
        <button type="button" className="decide" disabled={busy || (order.length < picks && !expired)}
          onClick={() => onDecide({ type: expired ? 'timeout' : 'select', order, ms: readTime() })}>
          {busy ? '準備中…' : expired ? 'もう一度送る' : order.length < picks ? `あと${picks - order.length}匹` : `この${picks}匹で始める`}
        </button>
      </footer>
    </main>
  );
}
