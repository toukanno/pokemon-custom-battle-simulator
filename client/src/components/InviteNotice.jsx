import PokemonSprite from './PokemonSprite';
import { infoOf } from '../utils/originals';
import { POOLS } from '../utils/pools';
import { styleOf } from '../utils/styles';

/** What a visitor sees who came with a 挑戦状リンク. */
export default function InviteNotice({ invite, team, slot, onAccept, onDecline, busy }) {
  const { data, message, pool, tries } = invite;
  const { label, min } = styleOf(invite.style);
  const enough = team.length >= min;
  return (
    <section className="setup-resume invite-notice" aria-label="挑戦状">
      <div>
        <h3>{tries > 0 ? 'この挑戦状、まだ倒せていない' : '挑戦状が届いた！'}</h3>
        {message && <blockquote>{message}</blockquote>}
        <p>{label}・{POOLS.find(({ id }) => id === pool).label}。下のチームを、CPU「つよい」が操る。</p>
      </div>
      <ul>
        {invite.team.map((member) => {
          const { ja, sprite } = infoOf(data, member);
          return <li key={member.species}><PokemonSprite sprite={sprite} size={52} /><small>{ja}</small></li>;
        })}
      </ul>
      <button type="button" className="quick-match" disabled={busy || !enough} onClick={() => onAccept(team)}>{enough ? `チーム${slot + 1}で受けて立つ` : `チーム${slot + 1}は${min}匹に足りない`}</button>
      <button type="button" className={enough ? 'secondary' : 'quick-match'} disabled={busy} onClick={() => onAccept(null)}>おまかせのチームで受けて立つ</button>
      <button type="button" className="secondary" disabled={busy} onClick={onDecline}>やめておく</button>
    </section>
  );
}
