import { useCallback, useEffect, useRef, useState } from 'react';

const TICK = 200;

/**
 * Counts down one decision. `limit` is how many milliseconds it may take; null
 * means there is nothing to decide, for example while a turn is being shown.
 * `paused` holds the clock while the choice is on its way to the server: if
 * that fails, the same decision goes on with the time it had left.
 *
 * `onExpire` is a ref holding what to do when time runs out. It is called once
 * per decision.
 *
 * Time is read from the clock on the wall rather than counted in ticks, so it
 * stays right when the browser slows a hidden tab down.
 */
export default function useDecisionClock({ limit, decision, paused, onExpire }) {
  const run = useRef({ decision: null, startedAt: 0, pausedAt: null, expired: false });
  const [reading, setReading] = useState({ decision: null, used: 0 });

  useEffect(() => {
    if (limit === null) return undefined;
    if (run.current.decision !== decision) run.current = { decision, startedAt: Date.now(), pausedAt: null, expired: false };
    const current = run.current;
    if (paused) {
      current.pausedAt = Date.now();
      return undefined;
    }
    if (current.pausedAt !== null) {
      current.startedAt += Date.now() - current.pausedAt;
      current.pausedAt = null;
    }
    if (current.expired) return undefined;

    const update = () => {
      const used = Date.now() - current.startedAt;
      setReading({ decision, used });
      if (used >= limit) {
        clearInterval(timer);
        current.expired = true;
        onExpire.current?.(used);
      }
    };
    const timer = setInterval(update, TICK);
    // Not at once: if the time is already up, `onExpire` still belongs to the last render.
    const first = setTimeout(update, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [limit, decision, paused, onExpire]);

  const readTime = useCallback(() => Date.now() - run.current.startedAt, []);
  const used = reading.decision === decision ? reading.used : 0;
  return { used: limit === null ? used : Math.min(used, limit), expired: limit !== null && used >= limit, readTime };
}
