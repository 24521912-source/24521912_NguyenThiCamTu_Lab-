import { useCallback, useEffect, useState } from 'react';

import { fetchPosts } from '../../services/postsApi';
import { mergeInitialPosts, prependPost } from './feedState';
import type { Post } from './post.schema';

export type FeedStatus = 'loading' | 'ready' | 'error';

export type LoadPosts = (signal: AbortSignal) => Promise<Post[]>;

export interface SocialFeedOptions {
  /** Must be a stable reference; changing it reloads the feed. */
  loadPosts?: LoadPosts;
}

/** Single owner of the feed state. */
export function useSocialFeed({ loadPosts = fetchPosts }: SocialFeedOptions = {}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [status, setStatus] = useState<FeedStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    loadPosts(controller.signal).then(
      (initial) => {
        if (controller.signal.aborted) return;
        setPosts((prev) => mergeInitialPosts(prev, initial));
        setError(null);
        setStatus('ready');
      },
      (reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : 'Failed to load posts.');
        setStatus('error');
      },
    );

    return () => controller.abort();
  }, [loadPosts, attempt]);

  const addPost = useCallback((doc: Post) => {
    setPosts((prev) => prependPost(prev, doc));
  }, []);

  const retry = useCallback(() => {
    setStatus('loading');
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { posts, status, error, addPost, retry };
}
