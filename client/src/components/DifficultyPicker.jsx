import { DIFFICULTIES } from '../utils/difficulty';

export default function DifficultyPicker({ value, onChange, disabled }) {
  return (
    <fieldset className="difficulty-picker" disabled={disabled}>
      <legend>CPUの強さ</legend>
      {DIFFICULTIES.map(({ id, label, description }) => (
        <label key={id}>
          <input type="radio" name="difficulty" value={id} checked={value === id}
            onChange={() => onChange(id)} />
          <strong>{label}</strong>
          <small>{description}</small>
        </label>
      ))}
    </fieldset>
  );
}
