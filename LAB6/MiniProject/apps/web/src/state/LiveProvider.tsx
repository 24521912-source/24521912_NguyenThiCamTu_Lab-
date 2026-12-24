import { snapshotSchema } from '@s3t/contracts';
import type { Delta } from '@s3t/contracts';
import { createContext, use, useEffect, useMemo, useReducer, useState } from 'react';
import type { ReactNode } from 'react';

import { errorMessage, requestJson } from '../lib/http.ts';
import { subscribeToDeltas } from '../lib/pusher.ts';
import type { Connection } from '../lib/pusher.ts';
import { initialLiveState, liveReducer } from './live.ts';
import type { LiveData } from './live.ts';
import { recordBatch } from './telemetry.ts';

/** Live events are applied together at this interval, so a burst causes one render. */
export const FLUSH_MS = 100;

export interface LiveStatus {
  hasLoaded: boolean;
  error: string | null;
  connection: Connection;
}
export interface LiveActions {
  retry: () => void;
  /** Adds records that the API returned to this page, before their live event arrives. */
  apply: (deltas: Delta[]) => void;
}

// Split by how often each part changes: actions never, status rarely, data with every event.
const DataContext = createContext<LiveData>(initialLiveState.data);
const StatusContext = createContext<LiveStatus>(initialLiveState);
const ActionsContext = createContext<LiveActions>({ retry: () => {}, apply: () => {} });

export const useLiveData = () => use(DataContext);
export const useLiveStatus = () => use(StatusContext);
export const useLiveActions = () => use(ActionsContext);

export function LiveProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(liveReducer, initialLiveState);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    dispatch({ type: 'snapshot-requested' });
    requestJson('/api/v2/snapshot', snapshotSchema, { signal }).then(
      (snapshot) => !signal.aborted && dispatch({ type: 'snapshot-loaded', snapshot }),
      (error: unknown) => !signal.aborted && dispatch({ type: 'snapshot-failed', message: errorMessage(error) }),
    );
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    let queue: Delta[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToDeltas({
      onDelta: (delta) => {
        queue.push(delta);
        timer ??= setTimeout(() => {
          dispatch({ type: 'deltas-received', deltas: queue });
          recordBatch(queue.map((delta) => delta.committedAt));
          queue = [];
          timer = undefined;
        }, FLUSH_MS);
      },
      onConnection: (connection) => dispatch({ type: 'connection-changed', connection }),
      // Changes saved before the subscription was active produced no event for this page.
      onSubscribed: () => setAttempt((value) => value + 1),
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  const { data, hasLoaded, error, connection } = state;
  const status = useMemo(() => ({ hasLoaded, error, connection }), [hasLoaded, error, connection]);
  const actions = useMemo<LiveActions>(
    () => ({
      retry: () => setAttempt((value) => value + 1),
      apply: (deltas) => dispatch({ type: 'deltas-received', deltas }),
    }),
    [],
  );

  return (
    <ActionsContext value={actions}>
      <StatusContext value={status}>
        <DataContext value={data}>{children}</DataContext>
      </StatusContext>
    </ActionsContext>
  );
}
