import { formatClock } from '../utils/champions';

/** Remaining time. The last ten seconds are marked by words as well as colour. */
export default function Countdown({ label, ms, urgentBelow = 10_000 }) {
  const urgent = ms <= urgentBelow;
  return (
    <span className={urgent ? 'countdown urgent' : 'countdown'} role="timer" aria-label={`${label} ${formatClock(ms)}`}>
      <small>{urgent ? `${label}わずか` : label}</small>
      <b>{formatClock(ms)}</b>
    </span>
  );
}
