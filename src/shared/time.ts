import { useEffect, useState } from 'react';

export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return now;
}

const clocks = new Map<string, Intl.DateTimeFormat>();

export function clockTime(now: Date, timeZone?: string, seconds = false) {
  const key = timeZone + String(seconds);
  let clock = clocks.get(key);
  if (!clock) {
    clock = new Intl.DateTimeFormat('en-GB', {
      timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
      second: seconds ? '2-digit' : undefined,
    });
    clocks.set(key, clock);
  }
  return clock.format(now);
}
