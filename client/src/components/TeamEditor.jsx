import { useState } from 'react';
import MemberEditor from './MemberEditor';
import PokemonSprite, { ItemSprite } from './PokemonSprite';
import SpeciesPicker from './SpeciesPicker';
import { TEAM_SIZE, createMember } from '../utils/champions';
import './TeamEditor.css';

export default function TeamEditor({ data, team, onChange, onStart, onRandom, busy }) {
  // The index of the member being edited, or null while choosing a new one.
  const [selected, setSelected] = useState(null);
  const current = selected === null ? null : team[selected] ?? null;
  const missing = Math.max(0, TEAM_SIZE.min - team.length);

  function add(speciesId) {
    onChange([...team, createMember(data, speciesId, team)]);
    if (team.length + 1 === TEAM_SIZE.max) setSelected(TEAM_SIZE.max - 1);
  }

  async function randomize() {
    if (await onRandom()) setSelected(0);
  }

  return (
    <div className="team-editor">
      <section className="team-strip" aria-label="自分のチーム">
        <div className="strip-heading">
          <h3>自分のチーム <span>{team.length}/{TEAM_SIZE.max}</span></h3>
          <div>
            <button type="button" disabled={busy} onClick={randomize}>おまかせ編成</button>
            <button type="button" disabled={busy || team.length === 0} onClick={() => { onChange([]); setSelected(null); }}>全部外す</button>
          </div>
        </div>
        <ol>
          {Array.from({ length: TEAM_SIZE.max }, (_, index) => {
            const member = team[index];
            const active = member ? selected === index : selected === null && index === team.length;
            return (
              <li key={index}>
                <button type="button" className={member ? 'slot' : 'slot empty'} aria-pressed={active}
                  onClick={() => setSelected(member ? index : null)}>
                  {member ? (
                    <>
                      <PokemonSprite sprite={data.species[member.species].sprite} size={56} />
                      <ItemSprite item={data.items[member.item]} size={22} />
                      <strong>{data.species[member.species].ja}</strong>
                    </>
                  ) : <><span aria-hidden="true">＋</span><small>追加</small></>}
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className="start-match" disabled={busy || missing > 0} onClick={onStart}>
          {busy ? '準備中…' : missing > 0 ? `あと${missing}匹で対戦できます` : 'このチームで対戦する'}
        </button>
      </section>

      {current ? (
        <MemberEditor key={current.species} data={data} member={current}
          takenItems={team.flatMap(({ item }, index) => (index === selected || !item ? [] : item))}
          onChange={(member) => onChange(team.map((entry, index) => (index === selected ? member : entry)))}
          onRemove={() => { onChange(team.filter((_, index) => index !== selected)); setSelected(null); }} />
      ) : <SpeciesPicker data={data} team={team} onPick={add} />}
    </div>
  );
}
