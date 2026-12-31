import { useEffect, useRef, useState } from 'react';
import MemberEditor from './MemberEditor';
import PokemonSprite, { ItemSprite } from './PokemonSprite';
import SpeciesPicker from './SpeciesPicker';
import { TEAM_SIZE, createMember } from '../utils/champions';
import { barredFrom, kindsJa } from '../utils/kinds';
import { infoOf, isOriginal } from '../utils/originals';

/** `saving` is what the button beside the start says and does: { label, done, onPress }. */
export default function TeamEditor({ data, min, team, without, saving, onChange, onStart, onRandom, busy }) {
  // The index of the member being edited, or null while choosing a new one.
  const [chosen, setChosen] = useState(null);
  // The team before it was replaced as a whole, so that can be undone.
  const [previous, setPrevious] = useState(null);
  const panel = useRef(null);
  const moved = useRef(false);
  // There is nothing to add to a full team, so it opens on its first member.
  const selected = team[chosen] ? chosen : team.length >= TEAM_SIZE.max ? 0 : null;
  const current = selected === null ? null : team[selected];
  const missing = Math.max(0, min - team.length);
  // They stay in the team, in case their kind is allowed again.
  const barred = barredFrom(data, team, without);

  function select(index) {
    moved.current = true;
    setChosen(index);
  }

  function change(next) {
    setPrevious(null);
    onChange(next);
  }

  // What was just picked opens at once, so its moves, points and nature are in sight.
  function add(speciesId) {
    change([...team, createMember(data, speciesId, team)]);
    select(team.length);
  }

  async function randomize() {
    if (!await onRandom()) return;
    setPrevious(team.length > 0 ? team : null);
    select(0);
  }

  function clear() {
    onChange([]);
    setPrevious(team);
    setChosen(null);
  }

  // Whoever picks from far down the list should see what opened.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const { top } = panel.current.getBoundingClientRect();
    if (top < 0 || top > window.innerHeight / 2) panel.current.scrollIntoView({ block: 'start' });
    if (!panel.current.contains(document.activeElement)) panel.current.focus({ preventScroll: true });
  }, [selected]);

  return (
    <div className="team-editor">
      <section className="team-strip" aria-label="自分のチーム">
        <div className="strip-heading">
          <h3>自分のチーム <span>{team.length}/{TEAM_SIZE.max}</span></h3>
          <div>
            <button type="button" disabled={busy} onClick={randomize}>おまかせ編成</button>
            {previous
              ? <button type="button" disabled={busy} onClick={() => change(previous)}>元に戻す</button>
              : <button type="button" disabled={busy || team.length === 0} onClick={clear}>全部外す</button>}
          </div>
        </div>
        {barred.length > 0 && <p className="strip-barred" role="status">「特別なポケモン」で{kindsJa(barred.map(({ species }) => data.species[species].kind))}を「なし」にしているので、{barred.map((member) => infoOf(data, member).ja).join('・')}は使えません。外すか「あり」に戻してください。</p>}
        {team.length > 0 && <p className="strip-hint">ポケモンを押すと、技・努力値・性格・特性・持ち物を変えられます。</p>}
        <ol>
          {Array.from({ length: TEAM_SIZE.max }, (_, index) => {
            const member = team[index];
            const active = member ? selected === index : selected === null && index === team.length;
            return (
              <li key={index}>
                <button type="button" className={member ? `slot${barred.includes(member) ? ' barred' : ''}` : 'slot empty'} aria-pressed={active}
                  onClick={() => select(member ? index : null)}>
                  {member ? (
                    <>
                      <PokemonSprite sprite={data.species[member.species].sprite} size={56} />
                      <ItemSprite item={data.items[member.item]} size={22} />
                      <strong>{infoOf(data, member).ja}</strong>
                      <small className="slot-action">{barred.includes(member) ? '使えない' : active ? '変更中' : '変更'}</small>
                    </>
                  ) : <><span aria-hidden="true">＋</span><small>追加</small></>}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* A random team that is on its way would overwrite what is changed meanwhile. */}
      <div className="editor-panel" ref={panel} tabIndex={-1} inert={busy}>
        {current ? (
          <MemberEditor key={current.species} data={data} member={current}
            takenItems={team.flatMap(({ item }, index) => (index === selected || !item ? [] : item))}
            otherNames={team.flatMap(({ species, name }, index) => (index !== selected && isOriginal(data, species) ? name : []))}
            onChange={(member) => change(team.map((entry, index) => (index === selected ? member : entry)))}
            onNext={team.length < TEAM_SIZE.max ? () => select(null) : null}
            onRemove={() => { change(team.filter((_, index) => index !== selected)); select(null); }} />
        ) : <SpeciesPicker data={data} team={team} without={without} onPick={add} />}
      </div>

      {/* It stays in view, so a team can be saved from wherever it was changed. */}
      <div className="start-bar">
        {team.length > 0 && <button type="button" className="start-save" disabled={busy || saving.done} onClick={saving.onPress}>{saving.label}</button>}
        <button type="button" className="start-match" disabled={busy || missing > 0 || barred.length > 0} onClick={onStart}>
          {busy ? '準備中…' : missing > 0 ? `あと${missing}匹で対戦できます` : barred.length > 0 ? '使えないポケモンがいます' : `この${team.length}匹で対戦する`}
        </button>
      </div>
    </div>
  );
}
