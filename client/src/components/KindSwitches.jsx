import { KINDS, VIEW_JA } from '../utils/kinds';

/** A button for each special kind of Pokémon that says how it stands: あり, なし or だけ. */
export default function KindSwitches({ kinds = KINDS, stateOf, onPress, disabled = false }) {
  return (
    <div className="kind-switches">
      {kinds.map(({ id, label }) => (
        <button type="button" key={id} className={`is-${stateOf(id)}`} disabled={disabled} onClick={() => onPress(id)}>
          {label} <b>{VIEW_JA[stateOf(id)]}</b>
        </button>
      ))}
    </div>
  );
}
