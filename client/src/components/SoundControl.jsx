import { useEffect, useState } from 'react';
import { sound } from '../audio/player';
import { AUTO_TUNE, TUNES } from '../audio/tunes';
import { STAGES, drawStage } from '../utils/stages';
import { PACES, pace } from '../utils/pace';

const PLACES = Object.fromEntries(STAGES.map(({ id, ja }) => [id, ja]));

/** Mute, how loud the music and the effects are, the tune of the battles, and how fast a turn is shown. `stage` is the choice of place, which the open choice of tune follows. */
export default function SoundControl({ stage }) {
  const [settings, setSettings] = useState(sound.settings);
  const [open, setOpen] = useState(false);
  const [speed, setSpeed] = useState(pace.current);

  function change(next) {
    sound.change(next);
    setSettings(sound.settings);
  }

  function chooseTune(tune) {
    change({ tune, muted: false });
    // Left open, one of the tunes that it can turn out to be is heard.
    sound.listen(tune === AUTO_TUNE ? drawStage(stage, null) : tune);
  }

  // The tune that was tried out ends with the panel.
  useEffect(() => (open ? () => sound.listen(null) : undefined), [open]);

  return (
    <div className="sound-control" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <button type="button" className="header-link" aria-pressed={!settings.muted} onClick={() => change({ muted: !settings.muted })}>
        <span aria-hidden="true">♪ </span>音{settings.muted ? 'なし' : 'あり'}
      </button>
      <button type="button" className="header-link sound-open" aria-expanded={open} aria-controls="sound-levels" onClick={() => setOpen(!open)}>
        音と速さ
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
            対戦の曲
            <select value={settings.tune} aria-label="対戦の曲" onChange={({ target }) => chooseTune(target.value)}>
              <option value={AUTO_TUNE}>おまかせ（場所に合わせる）</option>
              {TUNES.map(({ id, ja }) => <option key={id} value={id}>{ja}{PLACES[id] && `（${PLACES[id]}）`}</option>)}
            </select>
          </label>
          <p>{settings.tune === AUTO_TUNE ? '特別な対戦や決着の試合、残り1匹では曲が変わる' : 'この曲が対戦の最後まで流れる'}</p>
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
