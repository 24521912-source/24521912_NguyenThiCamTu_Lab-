import { useCallback, useEffect, useState } from 'react';

import { fetchPosts } from '../../services/postsApi';
import { POST_INSERTED_EVENT, POSTS_CHANNEL } from '../../services/realtime';
import type { ConnectRealtime } from '../../services/realtime';
import { mergeInitialPosts, prependPost } from './feedState';
import { PostSchema } from './post.schema';
import type { Post } from './post.schema';

export type FeedStatus = 'loading' | 'ready' | 'error';

export type LoadPosts = (signal: AbortSignal) => Promise<Post[]>;

export interface SocialFeedOptions {
  /** Must be a stable reference; changing it reloads the feed. */
  loadPosts?: LoadPosts;
  /** Must be a stable reference; changing it reconnects. `null` disables realtime. */
  connectRealtime?: ConnectRealtime | null;
}

/** Single owner of the feed state: initial load, submissions and realtime deltas. */
export function useSocialFeed({ loadPosts = fetchPosts, connectRealtime = null }: SocialFeedOptions = {}) {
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

  // Delta sync: each event is validated and merged; the collection is never refetched.
  useEffect(() => {
    if (!connectRealtime) return;

    const client = connectRealtime();
    const channel = client.subscribe(POSTS_CHANNEL);

    channel.bind(POST_INSERTED_EVENT, (data: unknown) => {
      const parsed = PostSchema.safeParse(data);
      if (!parsed.success) return;
      const doc = parsed.data;
      setPosts((prev) => prependPost(prev, doc));
    });

    return () => {
      channel.unbind_all();
      client.unsubscribe(POSTS_CHANNEL);
      client.disconnect();
    };
  }, [connectRealtime]);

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
