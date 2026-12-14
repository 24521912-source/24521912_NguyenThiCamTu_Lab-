import { useEffect, useState } from 'react';
import type { CounterEventSource } from './eventSource.ts';

/** Counts events: subscribes once per source, reads the latest count, and unsubscribes on cleanup. */
export function useEventCounter(source: CounterEventSource): number {
  const [count, setCount] = useState(0);

  useEffect(() => source.subscribe(() => setCount((current) => current + 1)), [source]);

  return count;
}

/**
 * PLANTED INTERVIEW DEFECT (Challenge D fixture), kept only to reproduce the bugs in tests.
 * - The listener closes over the first render's `count`, so every event sets the same value.
 * - The effect returns no cleanup, so StrictMode remounts and unmounts leak listeners.
 */
export function useEventCounterUnsafe(source: CounterEventSource): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    source.subscribe(() => setCount(count + 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- planted stale-closure defect
  }, [source]);

  return count;
}
