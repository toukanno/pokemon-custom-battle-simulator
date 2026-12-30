import { Fragment } from 'react';
import BaseStatsButton, { StatTable } from './BaseStats';
import KnownFoes from './KnownFoes';
import PokemonSprite from './PokemonSprite';
import { baseStatsOf, statRows } from '../utils/baseStats';
import { BOOST_LABELS, STATS, activeMembers, megaForms } from '../utils/champions';
import { statusJa, typeJa } from '../utils/ja';
import { statsText } from '../utils/originals';

const describe = ({ ja, turns, layers }) => `${ja}${layers > 1 ? `×${layers}` : ''}${turns > 0 ? `（あと${turns}）` : ''}`;

/** Weather, terrain and the like, shown under the arena. */
export function FieldSummary({ state }) {
  const field = [state.weather, ...state.fields].filter(Boolean);
  const chips = [
    ...field.map((entry) => ({ entry, side: '' })),
    ...state.player.conditions.map((entry) => ({ entry, side: 'player', label: '味方' })),
    ...state.opponent.conditions.map((entry) => ({ entry, side: 'opponent', label: '相手' })),
  ];
  if (chips.length === 0) return null;
  return (
    <ul className="arena-field" aria-label="場の状態">
      {chips.map(({ entry, side, label }) => <li key={side + entry.id} className={side}>{label && <small>{label}</small>}{describe(entry)}</li>)}
    </ul>
  );
}

function Note({ text }) {
  return text ? <small>{text}</small> : null;
}

function ActiveDetails({ data, member, title, known, megaUsed }) {
  if (!member) return null;
  // The player's own stones are known. The opponent may hold any that fits until its item is seen.
  const megas = megaUsed ? [] : megaForms(data, member.species).filter(({ stone }) => (known || member.item ? stone === member.item : !member.lostItem));
  const unknown = known ? 'なし' : 'まだ不明';
  const boosts = Object.entries(member.boosts).map(([stat, stages]) => `${BOOST_LABELS[stat]}${stages > 0 ? '+' : ''}${stages}`);
  const item = data.items[member.item];
  const itemName = item?.ja ?? (member.lostItem ? `なし（${data.items[member.lostItem].ja}はもうない）` : unknown);
  const baseStats = baseStatsOf(data, member);
  const moves = member.moves.map((move) => data.moves[move.id ?? move]).filter(Boolean);
  return (
    <section>
      <h3>{title}：{member.ja}</h3>
      <dl>
        <dt>タイプ</dt><dd>{member.types.map(typeJa).join('・')}{member.tera && <Note text={`${typeJa(member.tera)}にテラスタル中。もとは${member.baseTypes.map(typeJa).join('・')}`} />}</dd>
        {member.teraType && !member.tera && <><dt>テラス</dt><dd>{typeJa(member.teraType)}</dd></>}
        <dt>特性</dt><dd>{data.abilities[member.ability] ?? unknown}<Note text={data.abilityNotes[member.ability]} /></dd>
        {megas.map(({ stone, form }) => (
          <Fragment key={stone}><dt>メガ後</dt><dd>{!known && !member.item && `${form.ja}なら `}{data.abilities[form.ability]}<Note text={data.abilityNotes[form.ability]} /></dd></Fragment>
        ))}
        <dt>持ち物</dt><dd>{itemName}<Note text={item?.note} /></dd>
        <dt>技</dt><dd>{moves.length > 0 ? moves.map((move) => <div key={move.ja}>{move.ja}<Note text={move.note} /></div>) : unknown}</dd>
        <dt>能力変化</dt><dd>{boosts.length > 0 ? boosts.join('、') : 'なし'}</dd>
        {(member.status || member.effects.length > 0) && <><dt>状態</dt><dd>{[member.status && statusJa(member.status), ...member.effects.map(({ ja }) => ja)].filter(Boolean).join('、')}</dd></>}
        {baseStats && <><dt>種族値</dt><dd>{statsText(baseStats)}</dd></>}
        {known && <><dt>能力</dt><dd>{STATS.slice(1).map(({ id, label }) => `${label}${member.stats[id]}`).join('・')}</dd></>}
      </dl>
    </section>
  );
}

/** Everything the player knows so far. Unseen details of the opponent aren't in the data at all. */
export default function BattleDetails({ data, view, series = null }) {
  return (
    <div className="arena-details">
      {activeMembers(view.opponent).map((member, i) => <ActiveDetails key={`opponent${i}`} data={data} member={member} title="相手" known={false} megaUsed={view.opponent.megaUsed} />)}
      {activeMembers(view.player).map((member, i) => <ActiveDetails key={`player${i}`} data={data} member={member} title="自分" known megaUsed={view.player.megaUsed} />)}
      <section>
        <h3>相手のチーム
          <BaseStatsButton className="stats-button" label="全員の種族値" title="種族値">
            <StatTable title="相手" rows={statRows(data, view.opponent, false)} />
            <StatTable title="自分" rows={statRows(data, view.player, true)} />
          </BaseStatsButton>
        </h3>
        <ul className="arena-foes">
          {view.opponent.team.map((member, index) => (
            <li key={index} className={member.fainted ? 'fainted' : member.seen ? 'seen' : ''}>
              <PokemonSprite sprite={member.sprite} size={40} />
              <small>{member.ja}</small>
              <small>{member.types.map(typeJa).join('・')}{member.tera && '（テラスタル）'}</small>
              <small>{member.fainted ? 'ひんし' : member.seen ? `${member.hp}%${member.status ? `・${statusJa(member.status)}` : ''}` : '未確認'}</small>
            </li>
          ))}
        </ul>
        {series && <KnownFoes data={data} team={view.opponent.team} known={series.known} />}
      </section>
    </div>
  );
}
