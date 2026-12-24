import { useEffect, useRef, useState } from 'react';

import type { Post } from '../../shared/post.schema.ts';
import type { Session } from '../auth/AuthProvider.tsx';
import { connectPusher } from '../realtime/pusher.ts';
import { subscribeToPosts } from '../realtime/subscribe.ts';

interface RealtimePostsOptions {
  session: Session;
  /** Grows whenever the session receives a fresh token. */
  tokenVersion: number;
  /** Both callbacks must be stable; a new one reconnects. */
  onPost: (post: Post) => void;
  /** Loads what was missed while there was no subscription. */
  onSubscribed: () => void;
}

/** Keeps one subscription for the session. Returns whether live updates are arriving. */
export function useRealtimePosts({ session, tokenVersion, onPost, onSubscribed }: RealtimePostsOptions): boolean {
  const [isLive, setIsLive] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const wasRefused = useRef(false);

  useEffect(() => {
    const pusher = connectPusher(session);
    if (!pusher) return undefined;

    const release = subscribeToPosts(pusher, session.uid, {
      onPost,
      onSubscribed: () => {
        setIsLive(true);
        onSubscribed();
      },
      onInterrupted: () => setIsLive(false),
      onRefused: () => {
        setIsLive(false);
        wasRefused.current = true;
      },
    });
    return () => {
      release();
      setIsLive(false);
    };
  }, [session, attempt, onPost, onSubscribed]);

  // A refused channel, for example because of an expired token, is worth another try now.
  useEffect(() => {
    if (!wasRefused.current) return;
    wasRefused.current = false;
    setAttempt((value) => value + 1);
  }, [tokenVersion]);

  return isLive;
}
