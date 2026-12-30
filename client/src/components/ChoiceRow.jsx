/** Choices side by side, one of which is on, with a line about that one. */
export default function ChoiceRow({ legend, name, choices, value, onChange, disabled }) {
  return (
    <fieldset disabled={disabled}>
      <legend>{legend}</legend>
      <div className="choice-row">
        {choices.map(({ id, label }) => (
          <label key={id}>
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
            {label}
          </label>
        ))}
      </div>
      <p className="choice-note" aria-live="polite">{choices.find(({ id }) => id === value)?.description}</p>
    </fieldset>
  );
}
