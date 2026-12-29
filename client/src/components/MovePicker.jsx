import { useEffect, useMemo, useRef, useState } from 'react';
import TypeBadge from './TypeBadge';
import { TYPES, categoryJa, moveSummary, searchKey, typeJa } from '../utils/ja';

export default function MovePicker({ data, species, moves, onConfirm, onClose }) {
  const [selected, setSelected] = useState(moves);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const entries = useMemo(() => {
    const query = searchKey(search);
    return species.moves.map((id) => [id, data.moves[id]])
      .filter(([id, move]) => (!query || searchKey(move.ja).includes(query) || id.includes(query)) &&
        (!type || move.type === type) && (!category || move.category === category))
      .sort(([, a], [, b]) => Number(species.types.includes(b.type)) - Number(species.types.includes(a.type)) || b.power - a.power);
  }, [data, species, search, type, category]);

  const toggle = (id) => setSelected((current) => (current.includes(id) ? current.filter((entry) => entry !== id)
    : current.length < 4 ? [...current, id] : current));

  return (
    <dialog ref={dialog} className="move-dialog" aria-label={`${species.ja}の技を選ぶ`} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header>
        <h3>{species.ja}の技</h3>
        <button type="button" className="dialog-close" aria-label="閉じる" onClick={onClose}>×</button>
      </header>
      <div className="filter-bar">
        <input type="search" aria-label="技名で検索" placeholder="技名で検索" value={search} onChange={(event) => setSearch(event.target.value)} />
        <select aria-label="技のタイプ" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">すべてのタイプ</option>
          {TYPES.map((id) => <option key={id} value={id}>{typeJa(id)}</option>)}
        </select>
        <select aria-label="技の分類" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">すべての分類</option>
          {['physical', 'special', 'status'].map((id) => <option key={id} value={id}>{categoryJa(id)}</option>)}
        </select>
      </div>
      <ul className="move-list">
        {entries.map(([id, move]) => {
          const checked = selected.includes(id);
          return (
            <li key={id}>
              <label className={checked ? 'checked' : ''}>
                <input type="checkbox" checked={checked} disabled={!checked && selected.length >= 4} onChange={() => toggle(id)} />
                <span className="move-list-name"><strong>{move.ja}</strong><TypeBadge type={move.type} /></span>
                <small>{moveSummary(move)}</small>
                {move.note && <small className="effect-note">{move.note}</small>}
              </label>
            </li>
          );
        })}
        {entries.length === 0 && <li className="picker-empty">当てはまる技がありません。</li>}
      </ul>
      <footer>
        <span role="status">{selected.length}/4{selected.length > 0 && `：${selected.map((id) => data.moves[id].ja).join('、')}`}</span>
        <button type="button" className="primary" disabled={selected.length === 0} onClick={() => onConfirm(selected)}>決定</button>
      </footer>
    </dialog>
  );
}
