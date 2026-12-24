import { useCallback, useEffect, useOptimistic, useReducer, useState } from 'react';

import { PostPayloadSchema } from '../../shared/post.schema.ts';
import type { Post } from '../../shared/post.schema.ts';
import { fetchPosts, toApiError } from '../api/posts.ts';
import type { Session } from '../auth/AuthProvider.tsx';
import { addOperation, removeOperations } from '../offline/queue.ts';
import type { Operation } from '../offline/queue.schema.ts';
import { addOptimistic, emptyState, postReducer } from '../state/post.store.ts';
import { useOfflineSync } from './useOfflineSync.ts';

export type LoadStatus = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

/** The feed of one account. Remount it (`key={uid}`) to switch accounts. */
export function usePosts(session: Session, tokenVersion: number) {
  const [state, dispatch] = useReducer(postReducer, emptyState);
  const [visibleState, showOptimistic] = useOptimistic(state, addOptimistic);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>({ kind: 'loading' });

  const onOperation = useCallback((operation: Operation) => dispatch({ type: 'operation', operation }), []);
  const onConfirmed = useCallback((post: Post) => dispatch({ type: 'canonical', posts: [post] }), []);
  const sync = useOfflineSync({ session, tokenVersion, onOperation, onConfirmed });
  const { flush } = sync;

  const refresh = useCallback(async () => {
    try {
      dispatch({ type: 'canonical', posts: await fetchPosts(session) });
      setLoadStatus({ kind: 'ready' });
    } catch (error: unknown) {
      setLoadStatus({ kind: 'error', message: toApiError(error).message });
    }
  }, [session]);

  useEffect(() => void refresh(), [refresh]);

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

  return { state: visibleState, loadStatus, refresh, submit, dismiss, sync };
}
