import { useCallback, useEffect, useRef, useState } from 'react';

const TICK = 200;

/**
 * Counts down one decision. `limit` is how many milliseconds it may take;
 * null stops the clock, for example while a turn is being shown.
 *
 * `onExpire` is a ref holding what to do when time runs out.
 *
 * Time is read from the clock on the wall rather than counted in ticks, so it
 * stays right when the browser slows a hidden tab down.
 */
export default function useDecisionClock(limit, decision, onExpire) {
  const startedAt = useRef(0);
  const [used, setUsed] = useState(0);

  useEffect(() => {
    if (limit === null) return undefined;
    startedAt.current = Date.now();
    const update = () => {
      const passed = Date.now() - startedAt.current;
      setUsed(passed);
      if (passed >= limit) {
        clearInterval(timer);
        onExpire.current?.(passed);
      }
    };
    const timer = setInterval(update, TICK);
    update();
    return () => clearInterval(timer);
    // A new decision restarts the clock even when its limit is the same.
  }, [limit, decision, onExpire]);

  const readTime = useCallback(() => Date.now() - startedAt.current, []);
  return { used: limit === null ? used : Math.min(used, limit), readTime };
}
