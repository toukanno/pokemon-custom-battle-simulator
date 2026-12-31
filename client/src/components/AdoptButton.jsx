import { useState } from 'react';

/** Puts one that was raised into a team, and says into which. `onAdopt` gives the team's place, or -1. */
export default function AdoptButton({ member, className = 'secondary', disabled, onAdopt }) {
  const [place, setPlace] = useState(-1);
  return (
    <button type="button" className={className} disabled={disabled || place >= 0} onClick={async () => setPlace(await onAdopt(member))}>
      <span role="status">{place >= 0 ? `チーム${place + 1}に入れた` : 'チームに入れる'}</span>
    </button>
  );
}
