import { RANDOM_STAGE, STAGES, stageImage } from '../utils/stages';

/** Chooses where the match is shown. */
export default function StagePicker({ value, onChange, disabled }) {
  return (
    <fieldset className="stage-picker" disabled={disabled}>
      <legend>対戦場所</legend>
      <div>
        {[{ id: RANDOM_STAGE, ja: 'おまかせ' }, ...STAGES].map(({ id, ja }) => (
          <label key={id} style={id === RANDOM_STAGE ? undefined : { backgroundImage: `url('${stageImage(id)}')` }}>
            <input type="radio" name="stage" value={id} checked={value === id} onChange={() => onChange(id)} />
            <span>{ja}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
