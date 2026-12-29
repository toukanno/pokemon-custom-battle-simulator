import { POOLS } from '../utils/pools';

/** Chooses between the regulation's Pokémon and all of them. */
export default function PoolPicker({ value, onChange, disabled }) {
  return (
    <fieldset className="difficulty-picker pool-picker" disabled={disabled}>
      <legend>使えるポケモン</legend>
      {POOLS.map(({ id, label, description }) => (
        <label key={id}>
          <input type="radio" name="pool" value={id} checked={value === id} onChange={() => onChange(id)} />
          <strong>{label}</strong>
          <small>{description}</small>
        </label>
      ))}
    </fieldset>
  );
}
