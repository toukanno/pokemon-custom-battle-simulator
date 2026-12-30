import { useEffect, useMemo, useRef, useState } from 'react';
import { searchKey } from '../utils/ja';

/** Picks the ability of an original, which can have nearly every one there is. */
export default function AbilityPicker({ data, species, current, onPick, onClose }) {
  const [search, setSearch] = useState('');
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const entries = useMemo(() => {
    const query = searchKey(search);
    return species.abilities.map((id) => ({ id, ja: data.abilities[id], note: data.abilityNotes[id] ?? '', aka: data.originals.aka[id] ?? '' }))
      .filter(({ id, ja, note, aka }) => !query || searchKey(ja).includes(query) || searchKey(note).includes(query) || searchKey(aka).includes(query) || id.includes(query))
      .sort((a, b) => a.ja.localeCompare(b.ja, 'ja'));
  }, [data, species, search]);

  return (
    <dialog ref={dialog} className="move-dialog" aria-label="特性を選ぶ" onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header>
        <h3>どの特性にする？</h3>
        <button type="button" className="dialog-close" aria-label="閉じる" onClick={onClose}>×</button>
      </header>
      <div className="filter-bar">
        <input type="search" aria-label="特性の名前や効果で検索" placeholder="名前や効果で検索（例：素早さ）" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      <ul className="move-list">
        {entries.map(({ id, ja, note }) => (
          <li key={id}>
            <button type="button" className={id === current ? 'known' : ''} disabled={id === current} onClick={() => onPick(id)}>
              <span className="move-list-name"><strong>{ja}</strong>{id === current && <span>今の特性</span>}{id === species.set.ability && <span>おすすめ</span>}</span>
              <small className="effect-note">{note}</small>
            </button>
          </li>
        ))}
        {entries.length === 0 && <li className="picker-empty">当てはまる特性がありません。</li>}
      </ul>
    </dialog>
  );
}
