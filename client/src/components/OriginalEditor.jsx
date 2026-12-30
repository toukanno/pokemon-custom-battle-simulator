import { useId, useState } from 'react';
import { STATS, createMember } from '../utils/champions';
import { TYPES, typeJa } from '../utils/ja';
import { cleanName, freeStats, nameProblem } from '../utils/originals';

/** The name, types and base stats of an original, which its player chooses. */
export default function OriginalEditor({ data, member, otherNames, headingId, onChange }) {
  const id = useId();
  // What is being typed. The team keeps the last name that can be used.
  const [typed, setTyped] = useState(member.name);
  const [first, second] = member.types;
  const { min, max, total } = data.originals.stats;
  const left = freeStats(data, member.baseStats);
  const problem = nameProblem(data, member.species, cleanName(data, typed), otherNames);

  function rename(text) {
    setTyped(text);
    const name = cleanName(data, text);
    if (!nameProblem(data, member.species, name, otherNames)) onChange({ name });
  }

  function setStat(index, value) {
    const wanted = Math.max(min, Math.min(max, Math.round(value) || min));
    onChange({ baseStats: member.baseStats.map((stat, place) => (place === index ? Math.min(wanted, stat + left) : stat)) });
  }

  function reset() {
    const usual = createMember(data, member.species, []);
    // It keeps its item: the usual one may be in somebody else's hands.
    onChange({ ...usual, item: member.item });
    setTyped(usual.name);
  }

  return (
    <div className="editor-own">
      <div className="editor-heading">
        <h4 id={headingId} tabIndex={-1}>名前・タイプ・種族値</h4>
        <button type="button" onClick={reset}>おすすめに戻す</button>
      </div>
      <div className="editor-fields">
        <label>名前（{data.originals.nameLength}文字まで）
          <input type="text" value={typed} autoComplete="off" spellCheck={false} aria-invalid={Boolean(problem)} aria-describedby={`${id}-name`}
            onChange={(event) => rename(event.target.value)} onBlur={() => setTyped(member.name)} />
          <small id={`${id}-name`} className={problem ? 'own-problem' : 'effect-note'} role="status">{problem ? `${problem}今の名前は「${member.name}」のまま。` : '対戦中のメッセージにも、この名前が出る。'}</small>
        </label>
        <label>タイプ1
          <select value={first} onChange={(event) => onChange({ types: [event.target.value, ...(second && second !== event.target.value ? [second] : [])] })}>
            {TYPES.map((type) => <option key={type} value={type}>{typeJa(type)}</option>)}
          </select>
        </label>
        <label>タイプ2
          <select value={second ?? ''} onChange={(event) => onChange({ types: [first, ...(event.target.value ? [event.target.value] : [])] })}>
            <option value="">なし</option>
            {TYPES.filter((type) => type !== first).map((type) => <option key={type} value={type}>{typeJa(type)}</option>)}
          </select>
        </label>
      </div>
      <div className="editor-heading own-stats-heading">
        <h4>種族値<small>1つ{min}〜{max}</small></h4>
        <span role="status">残り <strong>{left}</strong> / {total}</span>
      </div>
      {left === 0 && <p className="points-full">合計{total}を使い切っています。どれかを減らすと、ほかを増やせます。</p>}
      {STATS.map(({ id: stat, label }, index) => {
        const value = member.baseStats[index];
        return (
          <div className="point-row base-row" key={stat}>
            <span className="point-label">{label}</span>
            <strong className="point-stat">{value}</strong>
            <button type="button" aria-label={`${label}の種族値を1減らす`} disabled={value === min} onClick={() => setStat(index, value - 1)}>−</button>
            <input type="range" min={min} max={max} value={value} aria-label={`${label}の種族値`} onChange={(event) => setStat(index, Number(event.target.value))} />
            <button type="button" aria-label={`${label}の種族値を1増やす`} disabled={value === max || left === 0} onClick={() => setStat(index, value + 1)}>＋</button>
          </div>
        );
      })}
    </div>
  );
}
