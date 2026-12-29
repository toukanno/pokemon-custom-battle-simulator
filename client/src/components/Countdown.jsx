import { useEffect } from 'react';
import { sound } from '../audio/player';
import { formatClock } from '../utils/champions';

/** Remaining time. The last ten seconds are marked by words as well as colour, and `ticking` makes them heard. */
export default function Countdown({ label, ms, urgentBelow = 10_000, ticking = false }) {
  const urgent = ms <= urgentBelow;
  const beat = ticking && urgent && ms > 0 ? Math.ceil(ms / 1000) : null;
  useEffect(() => { if (beat !== null) sound.cue({ kind: 'hurry' }); }, [beat]);

  return (
    <span className={urgent ? 'countdown urgent' : 'countdown'} role="timer" aria-label={`${label} ${formatClock(ms)}`}>
      <small>{urgent ? `${label}わずか` : label}</small>
      <b>{formatClock(ms)}</b>
    </span>
  );
}
