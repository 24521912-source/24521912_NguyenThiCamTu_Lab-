import { useCallback, useEffect, useOptimistic, useReducer, useState } from 'react';

import { PostPayloadSchema } from '../../shared/post.schema.ts';
import { fetchPosts, sendPost, toApiError } from '../api/posts.ts';
import type { Session } from '../auth/AuthProvider.tsx';
import type { Operation } from '../offline/queue.schema.ts';
import { addOptimistic, emptyState, postReducer } from '../state/post.store.ts';

export type LoadStatus = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

/** The feed of one account. Remount it (`key={uid}`) to switch accounts. */
export function usePosts(session: Session) {
  const [state, dispatch] = useReducer(postReducer, emptyState);
  const [visibleState, showOptimistic] = useOptimistic(state, addOptimistic);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>({ kind: 'loading' });

  const refresh = useCallback(async () => {
    try {
      dispatch({ type: 'canonical', posts: await fetchPosts(session) });
      setLoadStatus({ kind: 'ready' });
    } catch (error: unknown) {
      setLoadStatus({ kind: 'error', message: toApiError(error).message });
    }
  }, [session]);

  useEffect(() => void refresh(), [refresh]);

  const send = useCallback(
    async (operation: Operation) => {
      const { clientRequestId, payload } = operation;
      try {
        dispatch({ type: 'canonical', posts: [await sendPost(session, { clientRequestId, ...payload })] });
      } catch (error: unknown) {
        const { kind, message } = toApiError(error);
        dispatch({
          type: 'operation',
          operation: {
            ...operation,
            state: kind === 'rejected' ? 'failed' : 'retryable',
            attempts: operation.attempts + 1,
            lastError: message,
          },
        });
      }
    },
    [session],
  );

  /** Call inside a transition. One call is one logical submission with one request ID. */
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
      await send(operation);
    },
    [session, send, showOptimistic],
  );

  /** Repeats the same request; the operation keeps its ID and payload. */
  const retry = useCallback(
    async (operation: Operation) => {
      dispatch({ type: 'operation', operation: { ...operation, state: 'pending' } });
      await send(operation);
    },
    [send],
  );

  const dismiss = useCallback((operation: Operation) => {
    dispatch({ type: 'dismiss', clientRequestId: operation.clientRequestId });
  }, []);

  return { state: visibleState, loadStatus, refresh, submit, retry, dismiss };
}
