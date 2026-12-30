import { useEffect, useRef, useState } from 'react';
import TwoStepButton from './TwoStepButton';

/** Moves through a finished match. */
export default function ReviewControls({ step, total, turn, over, replaces, auto, onAuto, onStep, onDetails, onPlay }) {
  const [target, setTarget] = useState(step);
  const next = useRef(null);
  useEffect(() => { next.current?.focus({ preventScroll: true }); }, []);

  return (
    <>
      <label className="review-step">
        <span>{turn > 0 ? `ターン${turn}` : '開始'}</span>
        <input type="range" min="1" max={total} value={target} aria-label="見返す場面" onChange={(event) => setTarget(Number(event.target.value))}
          onPointerUp={() => target !== step && onStep(target)} onKeyUp={() => target !== step && onStep(target)} />
        <small>{target}/{total}</small>
      </label>
      <div className="arena-command-grid review-buttons">
        <button type="button" disabled={step <= 1} onClick={() => onStep(step - 1)}>← 前の場面</button>
        <button type="button" className="arena-primary" ref={next} disabled={step >= total} onClick={() => onStep(step + 1)}>次の場面 →</button>
        <button type="button" aria-pressed={auto} disabled={step >= total} onClick={onAuto}>{auto && step < total ? '自動を止める' : '自動で進める'}</button>
        <button type="button" onClick={onDetails}>状況</button>
        {!over && (replaces ? <TwoStepButton label="ここからやり直す" confirm="途中の対戦をやめて始める" onConfirm={onPlay} /> : <button type="button" onClick={onPlay}>ここからやり直す</button>)}
      </div>
    </>
  );
}
