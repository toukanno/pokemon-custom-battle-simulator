import { useState } from 'react';
import { sound } from '../audio/player';
import { PACES, pace } from '../utils/pace';

/** Mute, how loud the music and the effects are, and how fast a turn is shown. */
export default function SoundControl() {
  const [settings, setSettings] = useState(sound.settings);
  const [open, setOpen] = useState(false);
  const [speed, setSpeed] = useState(pace.current);

  function change(next) {
    sound.change(next);
    setSettings(sound.settings);
  }

  return (
    <div className="sound-control" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <button type="button" className="header-link" aria-pressed={!settings.muted} onClick={() => change({ muted: !settings.muted })}>
        <span aria-hidden="true">♪ </span>音{settings.muted ? 'なし' : 'あり'}
      </button>
      <button type="button" className="header-link sound-open" aria-expanded={open} aria-controls="sound-levels" onClick={() => setOpen(!open)}>
        音量と速さ
      </button>
      {open && (
        <div className="sound-levels" id="sound-levels">
          {[['music', '音楽'], ['effects', '効果音']].map(([id, label]) => (
            <label key={id}>
              {label}
              <input type="range" min="0" max="100" step="5" value={Math.round(settings[id] * 100)}
                onChange={({ target }) => change({ [id]: Number(target.value) / 100, muted: false })}
                onPointerUp={() => id === 'effects' && sound.cue({ kind: 'hit', strength: 1 })} />
              <output>{Math.round(settings[id] * 100)}</output>
            </label>
          ))}
          <label>
            演出
            <select value={speed} aria-label="演出の速さ" onChange={({ target }) => { pace.change(Number(target.value)); setSpeed(pace.current); }}>
              {PACES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <button type="button" className="secondary" onClick={() => setOpen(false)}>閉じる</button>
        </div>
      )}
    </div>
  );
}
