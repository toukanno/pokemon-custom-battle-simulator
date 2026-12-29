import { useEffect, useMemo, useRef, useState } from 'react';
import TypeBadge from './TypeBadge';
import { TYPES, categoryJa, moveSummary, searchKey, typeJa } from '../utils/ja';

/** Picks the move for one of the four places; the rest stay as they are. */
export default function MovePicker({ data, species, moves, slot, onPick, onClose }) {
  const current = moves[slot];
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

  return (
    <dialog ref={dialog} className="move-dialog" aria-label={current ? `${data.moves[current].ja}を別の技に変える` : '技を追加する'} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header>
        <h3>{current ? `${data.moves[current].ja}を何に変える？` : 'どの技を追加する？'}</h3>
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
          const known = moves.includes(id);
          return (
            <li key={id}>
              <button type="button" className={known ? 'known' : ''} disabled={known} onClick={() => onPick(id)}>
                <span className="move-list-name"><strong>{move.ja}</strong><TypeBadge type={move.type} />{known && <span>{id === current ? '今の技' : '選択済み'}</span>}</span>
                <small>{moveSummary(move)}</small>
                {move.note && <small className="effect-note">{move.note}</small>}
              </button>
            </li>
          );
        })}
        {entries.length === 0 && <li className="picker-empty">当てはまる技がありません。</li>}
      </ul>
      {current && moves.length > 1 && (
        <footer><button type="button" className="danger-link" onClick={() => onPick(null)}>この技を外す</button></footer>
      )}
    </dialog>
  );
}
