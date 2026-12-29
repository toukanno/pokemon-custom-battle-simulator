import { useRef, useState } from 'react';
import MovePicker from './MovePicker';
import PokemonSprite, { ItemSprite } from './PokemonSprite';
import TypeBadge from './TypeBadge';
import {
  MAX_POINTS, MAX_POINTS_PER_STAT, NATURES, STATS, calculateStats, natureLabel, totalPoints,
} from '../utils/champions';
import { moveSummary } from '../utils/ja';

function groupItems(data, speciesId) {
  const own = [];
  const others = [];
  for (const [id, item] of Object.entries(data.items)) {
    if (item.mega) {
      if (item.mega[speciesId]) own.push([id, item]);
    } else others.push([id, item]);
  }
  others.sort(([, a], [, b]) => a.ja.localeCompare(b.ja, 'ja'));
  return { own, others };
}

export default function MemberEditor({ data, member, takenItems, onChange, onRemove }) {
  const [choosingMoves, setChoosingMoves] = useState(false);
  const chooseButton = useRef(null);
  const closePicker = () => {
    setChoosingMoves(false);
    chooseButton.current.focus({ preventScroll: true });
  };
  const species = data.species[member.species];
  const stats = calculateStats(species.stats, member.points, member.nature);
  const nature = NATURES.find(({ id }) => id === member.nature);
  const left = MAX_POINTS - totalPoints(member.points);
  const { own, others } = groupItems(data, member.species);
  const mega = data.megas[data.items[member.item]?.mega?.[member.species]];
  const patch = (changes) => onChange({ ...member, ...changes });

  function setPoints(stat, value) {
    const current = member.points[stat] ?? 0;
    const wanted = Math.max(0, Math.min(MAX_POINTS_PER_STAT, Math.round(value) || 0));
    patch({ points: { ...member.points, [stat]: Math.min(wanted, current + left) } });
  }

  const itemOption = ([id, item]) => (
    <option key={id} value={id} disabled={takenItems.includes(id)}>{item.ja}{takenItems.includes(id) ? '（使用中）' : ''}</option>
  );

  return (
    <section className="member-editor" aria-label={`${species.ja}の設定`}>
      <header>
        <PokemonSprite sprite={mega?.sprite ?? species.sprite} size={96} />
        <div>
          <h3>{species.ja}</h3>
          <span className="type-badges">{species.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
          {mega && (
            <p className="mega-note">{mega.ja}：{data.abilities[mega.ability]}
              <span className="type-badges">{mega.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
              <small className="effect-note">{data.abilityNotes[mega.ability]}</small>
            </p>
          )}
        </div>
        <button type="button" className="danger-link" onClick={onRemove}>外す</button>
      </header>

      <div className="editor-fields">
        <div>
          <label>特性
            <select value={member.ability} aria-describedby="ability-note" onChange={(event) => patch({ ability: event.target.value })}>
              {species.abilities.map((id) => <option key={id} value={id}>{data.abilities[id]}</option>)}
            </select>
          </label>
          <small id="ability-note" className="effect-note">{data.abilityNotes[member.ability]}</small>
        </div>
        <div>
          <label>持ち物
            <span className="with-icon">
              <ItemSprite item={data.items[member.item]} size={28} />
              <select value={member.item ?? ''} aria-describedby="item-note" onChange={(event) => patch({ item: event.target.value || null })}>
                <option value="">なし</option>
                {own.length > 0 && <optgroup label="メガシンカ">{own.map(itemOption)}</optgroup>}
                <optgroup label="持ち物">{others.map(itemOption)}</optgroup>
              </select>
            </span>
          </label>
          <small id="item-note" className="effect-note">{mega ? `対戦中に1回だけ、${mega.ja}になれる。` : data.items[member.item]?.note}</small>
        </div>
        <label>性格
          <select value={member.nature} onChange={(event) => patch({ nature: event.target.value })}>
            {NATURES.map((entry) => <option key={entry.id} value={entry.id}>{natureLabel(entry)}</option>)}
          </select>
        </label>
      </div>

      <div className="editor-moves">
        <div className="editor-heading"><h4>技</h4><button type="button" ref={chooseButton} onClick={() => setChoosingMoves(true)}>技を選ぶ</button></div>
        <ul>
          {member.moves.map((id) => (
            <li key={id}><TypeBadge type={data.moves[id].type} /><strong>{data.moves[id].ja}</strong><small>{moveSummary(data.moves[id])}</small>{data.moves[id].note && <small className="effect-note">{data.moves[id].note}</small>}</li>
          ))}
        </ul>
      </div>

      <div className="editor-points">
        <div className="editor-heading">
          <h4>能力ポイント</h4>
          <span role="status">残り <strong>{left}</strong> / {MAX_POINTS}</span>
          <button type="button" onClick={() => patch({ points: Object.fromEntries(STATS.map(({ id }) => [id, 0])) })}>リセット</button>
        </div>
        {STATS.map(({ id, label }) => {
          const points = member.points[id] ?? 0;
          const change = nature?.plus === id ? 'up' : nature?.minus === id ? 'down' : '';
          return (
            <div className="point-row" key={id}>
              <span className={`point-label ${change}`}>{label}{change && <span aria-hidden="true">{change === 'up' ? '↑' : '↓'}</span>}</span>
              <strong className="point-stat">{stats[id]}</strong>
              <button type="button" aria-label={`${label}を1減らす`} disabled={points === 0} onClick={() => setPoints(id, points - 1)}>−</button>
              <input type="range" min="0" max={MAX_POINTS_PER_STAT} value={points} aria-label={`${label}の能力ポイント`}
                onChange={(event) => setPoints(id, Number(event.target.value))} />
              <button type="button" aria-label={`${label}を1増やす`} disabled={points === MAX_POINTS_PER_STAT || left === 0} onClick={() => setPoints(id, points + 1)}>＋</button>
              <button type="button" className="point-max" disabled={points === MAX_POINTS_PER_STAT || left === 0} onClick={() => setPoints(id, MAX_POINTS_PER_STAT)}>最大</button>
              <span className="point-value">{points}</span>
            </div>
          );
        })}
      </div>

      {choosingMoves && (
        <MovePicker data={data} species={species} moves={member.moves} onClose={closePicker}
          onConfirm={(moves) => { patch({ moves }); closePicker(); }} />
      )}
    </section>
  );
}
