import { useEffect, useState } from 'react';

import { emptyTrackerState, mergeTrackerRecords } from '../data/mergeTrackerRecords.ts';
import type { ConnectionStatus, TrackerSource } from '../data/realtimeRepository.ts';

/** Subscribes while mounted and keeps validated records with the connection state. */
export function useTrackerData(source: TrackerSource) {
  const [records, setRecords] = useState(emptyTrackerState);
  const [status, setStatus] = useState<ConnectionStatus>('loading');
  /** False until the first complete load, so missing data is not shown as an empty season. */
  const [hasLoaded, setHasLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(
    () =>
      source.subscribe({
        onDelta: (delta) => setRecords((current) => mergeTrackerRecords(current, delta)),
        onStatus: (next) => {
          setStatus(next);
          if (next === 'connected') setHasLoaded(true);
        },
      }),
    [source, attempt],
  );

  function retry() {
    // A new subscription resends every record, but it cannot report deletions missed since the failure.
    setRecords(emptyTrackerState);
    setHasLoaded(false);
    setAttempt((current) => current + 1);
  }

  return { records, status, hasLoaded, retry };
}
