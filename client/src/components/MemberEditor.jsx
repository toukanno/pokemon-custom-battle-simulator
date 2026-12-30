import { useEffect, useId, useRef, useState } from 'react';
import AbilityPicker from './AbilityPicker';
import BaseStatsButton, { StatBars } from './BaseStats';
import MovePicker from './MovePicker';
import OriginalEditor from './OriginalEditor';
import PokemonSprite, { ItemSprite } from './PokemonSprite';
import TypeBadge from './TypeBadge';
import {
  MAX_POINTS, MAX_POINTS_PER_STAT, NATURES, STATS, calculateStats, canHold, megaForms, natureLabel, totalPoints,
} from '../utils/champions';
import { TERA_TYPES, moveSummary, typeJa } from '../utils/ja';
import { infoOf, isOriginal } from '../utils/originals';
import { kindJa } from '../utils/kinds';

function groupItems(data, speciesId) {
  const own = [];
  const others = [];
  // Some forms are nothing without their item.
  const fixed = data.species[speciesId].items;
  if (fixed) return { own, fixed, others: fixed.map((id) => [id, data.items[id]]) };
  for (const [id, item] of Object.entries(data.items)) {
    if (item.mega) {
      if (item.mega[speciesId]) own.push([id, item]);
    } else if (canHold(data, speciesId, id)) others.push([id, item]);
  }
  others.sort(([, a], [, b]) => a.ja.localeCompare(b.ja, 'ja'));
  return { own, others };
}

export default function MemberEditor({ data, member, takenItems, otherNames, onChange, onRemove, onNext }) {
  // Which of the four moves is being replaced, if any.
  const [moveSlot, setMoveSlot] = useState(null);
  const [choosingAbility, setChoosingAbility] = useState(false);
  const abilityButton = useRef(null);
  const moveList = useRef(null);
  const id = useId();
  // Once the dialog is gone, the keyboard goes back to the move it was opened from.
  const returnTo = useRef(null);
  useEffect(() => {
    if (moveSlot !== null || returnTo.current === null) return;
    const buttons = moveList.current.querySelectorAll('button');
    buttons[Math.min(returnTo.current, buttons.length - 1)].focus({ preventScroll: true });
    returnTo.current = null;
  }, [moveSlot]);
  const closePicker = () => {
    returnTo.current = moveSlot;
    setMoveSlot(null);
  };
  const original = isOriginal(data, member.species);
  const species = infoOf(data, member);
  const stats = calculateStats(species.stats, member.points, member.nature);
  const nature = NATURES.find(({ id }) => id === member.nature);
  const left = MAX_POINTS - totalPoints(member.points);
  const { own, others, fixed } = groupItems(data, member.species);
  const megas = megaForms(data, member.species);
  const mega = data.megas[data.items[member.item]?.mega?.[member.species]];
  const patch = (changes) => onChange({ ...member, ...changes });

  function setMove(move) {
    const moves = [...member.moves];
    if (move) moves[moveSlot] = move;
    else moves.splice(moveSlot, 1);
    patch({ moves });
    closePicker();
  }

  function jump(section) {
    const heading = document.getElementById(`${id}-${section}`);
    heading.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  }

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
          <h3>{species.ja}{original && <small className="own-mark">{kindJa(species.kind)}</small>}</h3>
          <span className="type-badges">{species.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
          {mega && (
            <p className="mega-note">{mega.ja}：特性 {data.abilities[mega.ability]}
              <span className="type-badges">{mega.types.map((type) => <TypeBadge key={type} type={type} />)}</span>
            </p>
          )}
        </div>
        <button type="button" className="danger-link" onClick={onRemove}>外す</button>
      </header>

      <div className="editor-jumps" role="group" aria-label="変える所">
        {original ? <button type="button" onClick={() => jump('own')}>名前・種族値</button> : (
          <BaseStatsButton title={`${species.ja}の種族値`}>
            <StatBars title={species.ja} stats={species.stats} />
            {megas.map(({ stone, form }) => <StatBars key={stone} title={form.ja} stats={form.stats} before={species.stats} />)}
          </BaseStatsButton>
        )}
        <button type="button" onClick={() => jump('moves')}>技</button>
        <button type="button" onClick={() => jump('points')}>努力値</button>
        <button type="button" onClick={() => jump('nature')}>性格</button>
        {onNext && <button type="button" className="next-member" onClick={onNext}>＋ 次のポケモン</button>}
      </div>

      {original && <OriginalEditor key={member.species} data={data} member={member} otherNames={otherNames} headingId={`${id}-own`} onChange={patch} />}

      <div className="editor-fields">
        <div>
          {original ? (
            <div className="ability-choice">特性
              <button type="button" ref={abilityButton} aria-describedby="ability-note" onClick={() => setChoosingAbility(true)}>{data.abilities[member.ability]}<span className="change-mark">変える</span></button>
            </div>
          ) : <label>特性{megas.length > 0 && '（メガシンカ前）'}
            <select value={member.ability} aria-describedby="ability-note" onChange={(event) => patch({ ability: event.target.value })}>
              {species.abilities.map((id) => <option key={id} value={id}>{data.abilities[id]}</option>)}
            </select>
          </label>}
          <small id="ability-note" className="effect-note">{data.abilityNotes[member.ability]}</small>
          {megas.map(({ stone, form }) => (
            <p key={stone} className={`mega-ability ${member.item === stone ? 'ready' : ''}`}>
              <span>{form.ja}になると</span><strong>{data.abilities[form.ability]}</strong>
              <small className="effect-note">{data.abilityNotes[form.ability]}{member.item !== stone && `（${data.items[stone].ja}が必要）`}</small>
            </p>
          ))}
        </div>
        <div>
          <label>持ち物
            <span className="with-icon">
              <ItemSprite item={data.items[member.item]} size={28} />
              <select value={member.item ?? ''} aria-describedby="item-note" onChange={(event) => patch({ item: event.target.value || null })}>
                {!fixed && <option value="">なし</option>}
                {own.length > 0 && <optgroup label="メガシンカ">{own.map(itemOption)}</optgroup>}
                <optgroup label="持ち物">{others.map(itemOption)}</optgroup>
              </select>
            </span>
          </label>
          <small id="item-note" className="effect-note">{mega ? `対戦中に1回だけ、${mega.ja}になれる。` : data.items[member.item]?.note}</small>
        </div>
        <label>性格
          <select id={`${id}-nature`} value={member.nature} onChange={(event) => patch({ nature: event.target.value })}>
            {NATURES.map((entry) => <option key={entry.id} value={entry.id}>{natureLabel(entry)}</option>)}
          </select>
        </label>
        {member.tera && (
          <div>
            <label>テラスタイプ
              <span className="with-icon">
                <TypeBadge type={member.tera} />
                <select value={member.tera} disabled={Boolean(species.tera)} aria-describedby="tera-note" onChange={(event) => patch({ tera: event.target.value })}>
                  {TERA_TYPES.map((type) => <option key={type} value={type}>{typeJa(type)}</option>)}
                </select>
              </span>
            </label>
            <small id="tera-note" className="effect-note">{species.tera ? 'このポケモンのテラスタイプは決まっている。'
              : member.tera === 'stellar' ? 'タイプは変わらず、いろいろなタイプの技が1回ずつ強くなる。' : `対戦中に1回だけ、${typeJa(member.tera)}タイプになれる。${mega ? 'メガシンカする石を持っている間は使えない。' : ''}`}</small>
          </div>
        )}
      </div>

      <div className="editor-moves">
        <div className="editor-heading"><h4 id={`${id}-moves`} tabIndex={-1}>技</h4><span>押すと、覚えられる技から選び直せます</span></div>
        <ul ref={moveList}>
          {member.moves.map((move, index) => (
            <li key={index}>
              <button type="button" onClick={() => setMoveSlot(index)}>
                <TypeBadge type={data.moves[move].type} /><strong>{data.moves[move].ja}</strong><span className="change-mark">変える</span>
                <small>{moveSummary(data.moves[move])}</small>
                {data.moves[move].note && <small className="effect-note">{data.moves[move].note}</small>}
              </button>
            </li>
          ))}
          {member.moves.length < 4 && <li><button type="button" className="empty" onClick={() => setMoveSlot(member.moves.length)}>＋ 技を追加</button></li>}
        </ul>
      </div>

      <div className="editor-points">
        <div className="editor-heading">
          <h4 id={`${id}-points`} tabIndex={-1}>努力値<small>（能力ポイント）1つ{MAX_POINTS_PER_STAT}まで</small></h4>
          <span role="status">残り <strong>{left}</strong> / {MAX_POINTS}</span>
          <button type="button" onClick={() => patch({ points: Object.fromEntries(STATS.map((stat) => [stat.id, 0])) })}>リセット</button>
        </div>
        {left === 0 && <p className="points-full">使い切っています。どれかを−で減らすと、ほかを増やせます。</p>}
        {STATS.map(({ id: stat, label }) => {
          const points = member.points[stat] ?? 0;
          const change = nature?.plus === stat ? 'up' : nature?.minus === stat ? 'down' : '';
          return (
            <div className="point-row" key={stat}>
              <span className={`point-label ${change}`}>{label}{change && <span aria-hidden="true">{change === 'up' ? '↑' : '↓'}</span>}</span>
              <strong className="point-stat">{stats[stat]}</strong>
              <button type="button" aria-label={`${label}を1減らす`} disabled={points === 0} onClick={() => setPoints(stat, points - 1)}>−</button>
              <input type="range" min="0" max={MAX_POINTS_PER_STAT} value={points} aria-label={`${label}の努力値`}
                onChange={(event) => setPoints(stat, Number(event.target.value))} />
              <button type="button" aria-label={`${label}を1増やす`} disabled={points === MAX_POINTS_PER_STAT || left === 0} onClick={() => setPoints(stat, points + 1)}>＋</button>
              <button type="button" className="point-max" disabled={points === MAX_POINTS_PER_STAT || left === 0} onClick={() => setPoints(stat, MAX_POINTS_PER_STAT)}>最大</button>
              <span className="point-value">{points}</span>
            </div>
          );
        })}
      </div>

      {choosingAbility && (
        <AbilityPicker data={data} species={species} current={member.ability}
          onClose={() => { setChoosingAbility(false); abilityButton.current.focus({ preventScroll: true }); }}
          onPick={(ability) => { patch({ ability }); setChoosingAbility(false); abilityButton.current.focus({ preventScroll: true }); }} />
      )}
      {moveSlot !== null && (
        <MovePicker data={data} species={species} moves={member.moves} slot={moveSlot} onClose={closePicker} onPick={setMove} />
      )}
    </section>
  );
}
