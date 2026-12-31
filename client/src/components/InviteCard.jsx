import { useState } from 'react';
import ShareButtons from './ShareButtons';
import { MESSAGE_LENGTH, writeInvite } from '../utils/invite';

/** 挑戦状リンク: makes a link to the open team. `onCheck` asks the server whether that team can be played with. */
export default function InviteCard({ team, slot, pool, style, min, onCheck, busy }) {
  const [message, setMessage] = useState('');
  const [made, setMade] = useState(null);
  const link = writeInvite(window.location.origin, { team, pool, style, message });
  const enough = team.length >= min;

  return (
    <section className="challenge-card invite-card" aria-label="挑戦状リンク">
      <div>
        <h3>挑戦状リンク</h3>
        <p>今開いているチーム{slot + 1}をリンクにして送る。開いた人は、CPU「つよい」が操るこのチームと戦える。リンクを受け取った人は、調べればチームの中身も見られる。</p>
      </div>
      <label className="invite-message">ひとこと（{MESSAGE_LENGTH}文字まで、なしでもよい）
        <input type="text" value={message} maxLength={MESSAGE_LENGTH} autoComplete="off" placeholder="勝てるもんなら勝ってみ" onChange={(event) => setMessage(event.target.value)} />
      </label>
      {made === link ? (
        <div className="invite-made">
          <input type="text" readOnly value={link} aria-label="挑戦状のリンク" onFocus={(event) => event.target.select()} />
          <ShareButtons text={link} copyLabel="リンクをコピー" />
        </div>
      ) : (
        <div className="challenge-buttons">
          <button type="button" className="secondary" disabled={busy || !enough} onClick={async () => { if (await onCheck()) setMade(link); }}>{enough ? '挑戦状を作る' : `チームに${min}匹入れると作れる`}</button>
        </div>
      )}
    </section>
  );
}
