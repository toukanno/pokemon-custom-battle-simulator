import PartyList from './PartyList';
import PartyNotice from './PartyNotice';
import PartySave from './PartySave';

/**
 * Saves the open team under a name, and opens the list of what was saved.
 * `current` is the party the team belongs to and whether it is still like it;
 * `shown` is which of the two dialogs is open, if any.
 */
export default function PartyBar({ data, team, slot, current, parties, notice, unsaved, shown, onShow, busy, onSave, onOverwrite, onSaveAll, onOpen, onCopy, onRename, onRemove }) {
  const { party, kept } = current;
  const empty = team.length === 0;
  const state = empty ? 'ポケモンを入れると、名前をつけて残せます。'
    : kept ? <><b>「{party.name}」</b>保存ずみ</>
    : party ? <><b>「{party.name}」</b>から変更あり</>
    : 'このチームは、まだ名前をつけて保存していません。';

  return (
    <section className="party-bar" aria-label="パーティの保存">
      <p className="party-state">{state}</p>
      <div className="party-buttons">
        {party && !kept && <button type="button" className="party-save" disabled={busy || empty} onClick={() => onOverwrite(party)}>上書き保存</button>}
        <button type="button" className={party ? '' : 'party-save'} disabled={busy || empty} onClick={() => onShow('save')}>{party ? '別名で保存' : 'パーティを保存'}</button>
        <button type="button" disabled={busy} onClick={() => onShow('list')}>保存一覧<b>{parties.length}</b></button>
      </div>
      <PartyNotice notice={notice} disabled={busy} />
      {shown === 'save' && (
        <PartySave data={data} team={team} parties={parties} notice={notice} onClose={() => onShow(null)}
          onSave={(name) => { if (onSave(name)) onShow(null); }} onOverwrite={(same) => { if (onOverwrite(same)) onShow(null); }} />
      )}
      {shown === 'list' && (
        <PartyList parties={parties} current={current} team={team} slot={slot} notice={notice} unsaved={unsaved} busy={busy} onClose={() => onShow(null)}
          onOpen={async (chosen) => { if (await onOpen(chosen)) onShow(null); }} onOverwrite={onOverwrite} onSaveAll={onSaveAll} onCopy={onCopy} onRename={onRename} onRemove={onRemove} />
      )}
    </section>
  );
}
