import { useCallback, useEffect, useRef, useState } from 'react';

import type { Post } from '../../shared/post.schema.ts';
import { sendPost } from '../api/posts.ts';
import type { Session } from '../auth/AuthProvider.tsx';
import type { Operation } from '../offline/queue.schema.ts';
import { createReplayEngine } from '../offline/replay.ts';
import type { ReplayEngine, SyncStatus } from '../offline/replay.ts';

interface OfflineSyncOptions {
  session: Session;
  /** Grows whenever the session receives a fresh token. */
  tokenVersion: number;
  /** Both callbacks must be stable; a new one restarts the engine. */
  onOperation: (operation: Operation) => void;
  onConfirmed: (post: Post) => void;
}

/** Replays queued operations on load, after submissions, on `online` and on request. */
export function useOfflineSync({ session, tokenVersion, onOperation, onConfirmed }: OfflineSyncOptions) {
  const [status, setStatus] = useState<SyncStatus>('idle');
  const engineRef = useRef<ReplayEngine | null>(null);

  useEffect(() => {
    const engine = createReplayEngine({
      ownerUid: session.uid,
      send: ({ clientRequestId, payload }) => sendPost(session, { clientRequestId, ...payload }),
      onOperation,
      onConfirmed,
      onStatus: setStatus,
    });
    engineRef.current = engine;

    const handleOnline = () => engine.wake();
    window.addEventListener('online', handleOnline);
    engine.wake();

    return () => {
      window.removeEventListener('online', handleOnline);
      engine.stop();
    };
  }, [session, onOperation, onConfirmed]);

  useEffect(() => {
    if (tokenVersion > 0) engineRef.current?.wake(true);
  }, [tokenVersion]);

  /** Sends newly queued work. */
  const flush = useCallback(() => engineRef.current?.wake(), []);

  /** The user asked for a retry. After a 401 this needs a new token first. */
  const syncNow = useCallback(async () => {
    if (status === 'auth') {
      try {
        await session.getToken(true);
      } catch {
        return; // Still no valid session: the queue stays paused.
      }
    }
    engineRef.current?.wake(true);
  }, [session, status]);

  return { status, flush, syncNow };
}
