import { useState } from 'react';
import PartyDialog from './PartyDialog';
import PartyNotice from './PartyNotice';
import PokemonSprite from './PokemonSprite';
import { NAME_LENGTH, cleanPartyName, suggestName } from '../utils/parties';

/** Asks for the name to save a team under. */
export default function PartySave({ data, team, parties, notice, onSave, onOverwrite, onClose }) {
  const [text, setText] = useState(() => suggestName(data, team, parties));
  const name = cleanPartyName(text);
  const same = parties.find((party) => party.name === name);

  function submit(event) {
    event.preventDefault();
    if (same) onOverwrite(same);
    else if (name) onSave(name);
  }

  return (
    <PartyDialog title="パーティを保存" onClose={onClose}>
      <form className="party-form" onSubmit={submit}>
        <div className="party-look">{team.map(({ species }) => <PokemonSprite key={species} sprite={data.species[species].sprite} size={48} />)}</div>
        <label>パーティの名前
          <input type="text" data-first value={text} maxLength={NAME_LENGTH * 2} autoComplete="off" enterKeyHint="done" onChange={({ target }) => setText(target.value)} />
        </label>
        <p className="party-hint">{same ? `「${name}」はもうあります。別に残すなら、名前を変えてください。` : `${NAME_LENGTH}文字まで。このブラウザの中に保存します。`}</p>
        {notice?.failed && <PartyNotice notice={notice} />}
        <div className="party-form-buttons">
          <button type="button" onClick={onClose}>やめる</button>
          <button type="submit" className="party-save" disabled={!name}>{same ? '上書き保存' : '保存する'}</button>
        </div>
      </form>
    </PartyDialog>
  );
}
