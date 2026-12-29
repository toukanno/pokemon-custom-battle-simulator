import { useEffect, useRef, useState } from 'react';
import Countdown from './Countdown';
import PokemonSprite, { ItemSprite } from './PokemonSprite';
import TypeBadge from './TypeBadge';
import { PICK_SIZE, megaForms } from '../utils/champions';
import useDecisionClock from '../utils/useDecisionClock';
import './SelectionScreen.css';

export default function SelectionScreen({ data, match, busy, error, onDecide, onLeave }) {
  const [order, setOrder] = useState([]);
  const onExpire = useRef(null);
  const limit = match.limits.selection;
  const { used, expired, readTime } = useDecisionClock({ limit, decision: match.battleId, paused: busy, onExpire });
  const countdown = <Countdown label="残り" ms={limit - used} ticking />;
  const locked = busy || expired;
  useEffect(() => { onExpire.current = (ms) => onDecide({ type: 'timeout', order, ms }); });
  const { player, opponent } = match.view;

  function toggle(index) {
    setOrder((current) => (current.includes(index) ? current.filter((entry) => entry !== index)
      : current.length < PICK_SIZE ? [...current, index] : current));
  }

  return (
    <main className="selection">
      <header className="selection-heading">
        <div>
          <h2>選出</h2>
          <p>出す順に{PICK_SIZE}匹選んでください。1匹目が最初に出ます。</p>
        </div>
        {countdown}
      </header>

      <div className="selection-sides">
        <section aria-label="相手のチーム">
          <h3>相手のチーム</h3>
          <ul className="selection-foes">
            {opponent.team.map((member, index) => (
              <li key={index}>
                <PokemonSprite sprite={member.sprite} size={72} />
                <strong>{member.ja}</strong>
                <span className="type-badges">{member.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="自分のチーム">
          <h3>自分のチーム</h3>
          <ul className="selection-own">
            {player.team.map((member) => {
              const position = order.indexOf(member.index);
              const mega = megaForms(data, member.species).find(({ stone }) => stone === member.item)?.form;
              return (
                <li key={member.index}>
                  <button type="button" aria-pressed={position >= 0} disabled={locked || (position < 0 && order.length === PICK_SIZE)}
                    onClick={() => toggle(member.index)}>
                    <span className="pick-number">{position >= 0 ? position + 1 : ''}<span className="visually-hidden">{position >= 0 ? '番目' : '未選択'}</span></span>
                    <PokemonSprite sprite={member.sprite} size={64} />
                    <span className="pick-text">
                      <strong>{member.ja}</strong>
                      <span className="type-badges">{member.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
                      <small className="pick-item"><ItemSprite item={data.items[member.item]} size={20} />{data.items[member.item]?.ja ?? '持ち物なし'}</small>
                      <small>特性 {data.abilities[member.ability]}{mega && <b className="pick-mega"> → メガシンカ後 {data.abilities[mega.ability]}</b>}</small>
                      <small>{member.moves.map(({ id }) => data.moves[id].ja).join('・')}</small>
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
        <button type="button" className="decide" disabled={busy || (order.length < PICK_SIZE && !expired)}
          onClick={() => onDecide({ type: expired ? 'timeout' : 'select', order, ms: readTime() })}>
          {busy ? '準備中…' : expired ? 'もう一度送る' : order.length < PICK_SIZE ? `あと${PICK_SIZE - order.length}匹` : 'この3匹で始める'}
        </button>
      </footer>
    </main>
  );
}
