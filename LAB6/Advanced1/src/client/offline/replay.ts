import type { Post } from '../../shared/post.schema.ts';
import { toApiError } from '../api/posts.ts';
import { listOperations, removeOperations, updateOperation } from './queue.ts';
import type { Operation } from './queue.schema.ts';
import { retryDelay } from './retryPolicy.ts';

/**
 * - `idle`: nothing left to send
 * - `syncing`: a flush is running
 * - `offline`: waiting for the browser to come online
 * - `waiting`: the next automatic retry is scheduled
 * - `stalled`: automatic retries are used up; the operations stay queued
 * - `auth`: paused until there is a fresh session
 */
export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'waiting' | 'stalled' | 'auth';

interface ReplayOptions {
  ownerUid: string;
  /** Sends one operation as its owner. Rejects with an ApiRequestError. */
  send: (operation: Operation) => Promise<Post>;
  onOperation: (operation: Operation) => void;
  onConfirmed: (post: Post) => void;
  onStatus: (status: SyncStatus) => void;
}

export type ReplayEngine = ReturnType<typeof createReplayEngine>;

/** Sends the queued operations of one user, one at a time, with their original identity. */
export function createReplayEngine({ ownerUid, send, onOperation, onConfirmed, onStatus }: ReplayOptions) {
  let isRunning = false;
  let runAgain = false;
  let isStopped = false;
  let needsSession = false;
  let freshSessions = 0;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Goes through the queue once and returns the resulting status. */
  async function flush(): Promise<SyncStatus> {
    const operations = await listOperations(ownerUid);
    operations.forEach(onOperation);
    let status: SyncStatus = 'idle';

    for (const operation of operations) {
      if (operation.state === 'failed') continue;
      if (isStopped) return 'idle';
      if (navigator.onLine === false) return 'offline';

      onOperation({ ...operation, state: 'pending' });
      const sessionAtSend = freshSessions;
      let post: Post;

      try {
        post = await send(operation);
      } catch (error: unknown) {
        const { kind, message } = toApiError(error);
        const next: Operation = {
          ...operation,
          state: kind === 'rejected' ? 'failed' : 'retryable',
          attempts: operation.attempts + 1,
          lastError: message,
        };
        // False when an event or another tab confirmed the operation in the meantime.
        if (!(await updateOperation(next))) continue;
        onOperation(next);

        if (kind === 'auth') {
          // A session renewed while this request was running makes its 401 outdated.
          needsSession = sessionAtSend === freshSessions;
          return 'auth';
        }
        if (kind === 'unreachable') return 'waiting';
        if (kind === 'server') status = 'waiting';
        continue;
      }

      onConfirmed(post);
      await removeOperations(ownerUid, [operation.clientRequestId]);
    }
    return status;
  }

  async function run(): Promise<void> {
    if (isStopped || needsSession) return;
    clearTimeout(timer);
    if (isRunning) {
      runAgain = true;
      return;
    }

    isRunning = true;
    let status: SyncStatus;
    do {
      runAgain = false;
      onStatus('syncing');
      status = await flush().catch((error: unknown) => {
        console.error('The offline queue is not available:', error);
        return 'stalled' as const;
      });
    } while (runAgain && !isStopped && !needsSession);
    isRunning = false;
    if (isStopped) return;

    if (status === 'waiting') {
      failures += 1;
      const delay = retryDelay(failures);
      if (delay === null) status = 'stalled';
      else timer = setTimeout(() => void run(), delay);
    }
    onStatus(status);
  }

  return {
    /**
     * Starts a flush, or another one after the current flush, with a full retry budget.
     * After a 401 it does nothing until it is called with `hasFreshSession`.
     */
    wake(hasFreshSession = false) {
      if (hasFreshSession) {
        needsSession = false;
        freshSessions += 1;
      }
      failures = 0;
      void run();
    },
    /** A request already in flight still settles its queue record. */
    stop() {
      isStopped = true;
      clearTimeout(timer);
    },
  };
}
