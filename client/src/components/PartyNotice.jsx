/** What was just done with a party, and the way back. */
export default function PartyNotice({ notice, disabled }) {
  return (
    <div className="party-notice" role="status">
      {notice && (
        <p className={notice.failed ? 'failed' : ''}>
          <span>{notice.text}</span>
          {notice.undo && <button type="button" disabled={disabled} onClick={notice.undo}>元に戻す</button>}
        </p>
      )}
    </div>
  );
}
