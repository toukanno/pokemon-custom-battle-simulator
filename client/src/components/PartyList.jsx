import { useState } from 'react';
import PartyDialog from './PartyDialog';
import PartyNotice from './PartyNotice';
import PokemonSprite from './PokemonSprite';
import { NAME_LENGTH } from '../utils/parties';
import { DEFAULT_POOL } from '../utils/pools';

const dayOf = (at) => new Date(at).toLocaleDateString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric' });

/** Every saved party, to open, replace, copy, rename or delete. */
export default function PartyList({ parties, current, team, slot, notice, unsaved, busy, onOpen, onOverwrite, onSaveAll, onCopy, onRename, onRemove, onClose }) {
  const [renaming, setRenaming] = useState(null);
  return (
    <PartyDialog title={`保存したパーティ（${parties.length}）`} className="party-list-dialog" onClose={onClose}>
      <PartyNotice notice={notice} disabled={busy} />
      <div className="party-scroll">
        {unsaved > 0 && (
          <p className="party-unsaved"><span>編集中のチームのうち{unsaved}つは、まだここにありません。</span>
            <button type="button" disabled={busy} onClick={onSaveAll}>まとめて保存</button></p>
        )}
        {parties.length === 0 && <p className="party-hint">まだありません。「パーティを保存」を押すと、ここに並びます。</p>}
        <ul className="party-list">
          {parties.map((party) => {
            const isOpen = current.party?.id === party.id;
            return (
              <li key={party.id} className={isOpen ? 'is-open' : ''}>
                {renaming === party.id ? <RenameForm party={party} onCancel={() => setRenaming(null)} onDone={(name) => { if (onRename(party, name)) setRenaming(null); }} /> : (
                  <div className="party-title">
                    <strong>{party.name}</strong>
                    {isOpen && <span className="party-mark">{current.kept ? '編集中' : '編集中・変更あり'}</span>}
                    {party.pool !== DEFAULT_POOL && <span className="party-mark">全ポケモン</span>}
                    <small>{dayOf(party.at)}</small>
                  </div>
                )}
                <div className="party-row">
                  <div className="party-look" role="img" aria-label={party.look.map(({ ja }) => ja).join('、')}>
                    {party.look.map(({ sprite }, index) => <PokemonSprite key={index} sprite={sprite} size={48} />)}
                  </div>
                  <button type="button" className="party-save" disabled={busy} aria-label={`${party.name}を開く`} onClick={() => onOpen(party)}>開く</button>
                </div>
                <div className="party-actions" role="group" aria-label={`${party.name}の操作`}>
                  <button type="button" disabled={busy || team.length === 0 || (isOpen && current.kept)} onClick={() => onOverwrite(party)}>チーム{slot + 1}で上書き</button>
                  <button type="button" disabled={busy} onClick={() => onCopy(party)}>コピー</button>
                  <button type="button" disabled={busy} onClick={() => setRenaming(party.id)}>名前を変える</button>
                  <button type="button" className="delete" disabled={busy} onClick={() => onRemove(party)}>削除</button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </PartyDialog>
  );
}

function RenameForm({ party, onDone, onCancel }) {
  const [text, setText] = useState(party.name);
  return (
    <form className="party-rename" onSubmit={(event) => { event.preventDefault(); onDone(text); }}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); } }}>
      <input type="text" aria-label="新しい名前" autoFocus value={text} maxLength={NAME_LENGTH * 2} autoComplete="off" enterKeyHint="done" onChange={({ target }) => setText(target.value)} />
      <button type="submit">決定</button>
    </form>
  );
}
