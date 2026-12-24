import type { Post } from '@lab6-hw1/contracts';
import { useCallback, useEffect, useState } from 'react';

import { fetchPosts } from '../api/posts';

export type FeedStatus = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

export function usePosts() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [status, setStatus] = useState<FeedStatus>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchPosts(controller.signal).then(
      (loaded) => {
        if (controller.signal.aborted) return;
        setPosts(loaded);
        setStatus({ kind: 'ready' });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setStatus({ kind: 'error', message: error instanceof Error ? error.message : 'Unable to load posts.' });
      },
    );

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus({ kind: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  return { posts, status, retry };
}
