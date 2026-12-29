import { useState } from 'react';

/** Asks once more in place before doing something that can't be undone. */
export default function TwoStepButton({ label, confirm, disabled, onConfirm }) {
  const [asked, setAsked] = useState(false);
  return (
    <button type="button" className="secondary" disabled={disabled} onBlur={() => setAsked(false)}
      onClick={() => (asked ? onConfirm() : setAsked(true))}>
      {asked ? confirm : label}
    </button>
  );
}
