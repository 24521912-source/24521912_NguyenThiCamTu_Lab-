import { useCallback, useEffect, useOptimistic, useReducer, useState } from 'react';

import { PostPayloadSchema } from '../../shared/post.schema.ts';
import type { Post } from '../../shared/post.schema.ts';
import { fetchPosts, toApiError } from '../api/posts.ts';
import type { Session } from '../auth/AuthProvider.tsx';
import { addOperation, removeOperations } from '../offline/queue.ts';
import type { Operation } from '../offline/queue.schema.ts';
import { addOptimistic, emptyState, postReducer } from '../state/post.store.ts';
import { selectUnsyncedCount } from '../state/selectors.ts';
import { useOfflineSync } from './useOfflineSync.ts';
import { useRealtimePosts } from './useRealtimePosts.ts';

export type LoadStatus = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

/** The feed of one account. Remount it (`key={uid}`) to switch accounts. */
export function usePosts(session: Session, tokenVersion: number) {
  const [state, dispatch] = useReducer(postReducer, emptyState);
  const [visibleState, showOptimistic] = useOptimistic(state, addOptimistic);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>({ kind: 'loading' });

  const onOperation = useCallback((operation: Operation) => dispatch({ type: 'operation', operation }), []);
  // Whoever delivers a canonical record first (response, event or snapshot) confirms it.
  const onConfirmed = useCallback((post: Post) => dispatch({ type: 'canonical', posts: [post] }), []);
  const sync = useOfflineSync({ session, tokenVersion, onOperation, onConfirmed });
  const { flush } = sync;

  /** Records that did not come from the replay engine may still settle a queued operation. */
  const receive = useCallback(
    (posts: Post[]) => {
      dispatch({ type: 'canonical', posts });
      removeOperations(
        session.uid,
        posts.map((post) => post.clientRequestId),
      ).catch((error: unknown) => console.error('The offline queue is not available:', error));
    },
    [session],
  );

  const refresh = useCallback(async () => {
    try {
      receive(await fetchPosts(session));
      setLoadStatus({ kind: 'ready' });
    } catch (error: unknown) {
      setLoadStatus({ kind: 'error', message: toApiError(error).message });
    }
  }, [session, receive]);

  // On load, after a token refresh and when the connection returns.
  useEffect(() => {
    const load = () => void refresh();
    load();
    window.addEventListener('online', load);
    return () => window.removeEventListener('online', load);
  }, [refresh, tokenVersion]);

  const onPost = useCallback((post: Post) => receive([post]), [receive]);
  const isLive = useRealtimePosts({ session, tokenVersion, onPost, onSubscribed: refresh });

  // The queue is empty but a card is still waiting: another tab has sent it.
  const wasSentElsewhere = sync.status === 'idle' && selectUnsyncedCount(state) > 0;
  useEffect(() => {
    if (wasSentElsewhere) void refresh();
  }, [wasSentElsewhere, refresh]);

  /**
   * Call inside a transition. One call is one logical submission with one request ID.
   * Rejects without sending anything when the submission cannot be stored on this device.
   *
   * The optimistic card covers the time until the operation is stored; from then on it is
   * real state. The action must not wait for the network: React keeps every overlay until
   * all running actions finish, so one slow request would hold back the rollback of another.
   */
  const submit = useCallback(
    async (content: string) => {
      const operation: Operation = {
        clientRequestId: crypto.randomUUID(),
        ownerUid: session.uid,
        payload: PostPayloadSchema.parse({ content }),
        createdAt: new Date().toISOString(),
        state: 'pending',
        attempts: 0,
        lastError: null,
      };
      showOptimistic(operation);
      await addOperation(operation);
      onOperation(operation);
      flush();
    },
    [session, showOptimistic, onOperation, flush],
  );

  const dismiss = useCallback(async ({ ownerUid, clientRequestId }: Operation) => {
    await removeOperations(ownerUid, [clientRequestId]);
    dispatch({ type: 'dismiss', clientRequestId });
  }, []);

  return { state: visibleState, loadStatus, refresh, submit, dismiss, sync, isLive };
}
