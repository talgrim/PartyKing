import { useEffect, useState } from 'react';

/**
 * Counts down from the seconds the server last reported, on the device's own clock, so the page never polls and a
 * wrong clock on the phone does not matter (only how long passed since the answer). Null while there is nothing to
 * count (outside a window, or without a timeout); a new report from the server starts the count again.
 */
export const useCountdown = (secondsLeft: number | null): number | null => {
  const [remaining, setRemaining] = useState<number | null>(secondsLeft);

  useEffect(() => {
    if (secondsLeft == null) {
      setRemaining(null);
      return;
    }

    const deadline = Date.now() + secondsLeft * 1000;
    const tick = () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);

    return () => clearInterval(id);
  }, [secondsLeft]);

  return secondsLeft == null ? null : remaining;
};
