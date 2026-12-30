import { useEffect, useRef } from 'react';
import { RANDOM_STAGE, STAGES, stageImage } from '../utils/stages';

/** Chooses where the match is shown. */
export default function StagePicker({ value, onChange, disabled }) {
  const row = useRef(null);
  const chosen = useRef(null);
  // On a phone the places are in one row, where the chosen one can be out of sight.
  useEffect(() => {
    const [box, label] = [row.current, chosen.current];
    if (label) box.scrollLeft = label.offsetLeft - box.offsetLeft - (box.clientWidth - label.offsetWidth) / 2;
  }, []);
  return (
    <fieldset className="stage-picker" disabled={disabled}>
      <legend>対戦場所</legend>
      <div ref={row}>
        {[{ id: RANDOM_STAGE, ja: 'おまかせ' }, ...STAGES].map(({ id, ja }) => (
          <label key={id} ref={value === id ? chosen : undefined} style={id === RANDOM_STAGE ? undefined : { backgroundImage: `url('${stageImage(id)}')` }}>
            <input type="radio" name="stage" value={id} checked={value === id} onChange={() => onChange(id)} />
            <span>{ja}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
