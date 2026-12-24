import type { Post } from '@lab6-hw1/contracts';
import { useCallback, useEffect, useState } from 'react';

import { signMedia } from '../api/media';
import { createPost, fetchPosts } from '../api/posts';
import { mergePosts } from '../lib/mergePosts';
import { subscribeToPosts } from '../lib/pusher';
import { uploadToStorage } from '../lib/upload';

export type FeedStatus = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

export interface NewEvidence {
  file: File;
  caption: string;
}

/** Shown in the feed right after submitting, clearly marked as not published. */
export interface PendingPost {
  tempId: string;
  /** Known once the upload is signed; identifies the saved post if its event arrives first. */
  publicId?: string;
  caption: string;
  previewUrl: string;
  phase: 'uploading' | 'saving';
  /** Percentage of bytes reported by the browser. */
  progress: number;
}

export function usePosts() {
  const [posts, setPosts] = useState<Post[]>([]);
  // The form submits one post at a time.
  const [pending, setPending] = useState<PendingPost | null>(null);
  const [status, setStatus] = useState<FeedStatus>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchPosts(controller.signal).then(
      (loaded) => {
        if (controller.signal.aborted) return;
        setPosts((current) => mergePosts(current, loaded));
        setStatus({ kind: 'ready' });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setStatus({ kind: 'error', message: error instanceof Error ? error.message : 'Unable to load posts.' });
      },
    );

    return () => controller.abort();
  }, [attempt]);

  useEffect(
    () =>
      subscribeToPosts({
        onPost: (post) => setPosts((current) => mergePosts(current, [post])),
        // Posts saved before the subscription was active produced no event for this client.
        onSubscribed: () => setAttempt((value) => value + 1),
      }),
    [],
  );

  const retry = useCallback(() => {
    setStatus({ kind: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  /** Rejects when any step fails; the pending post is then rolled back. */
  const submitEvidence = useCallback(async ({ file, caption }: NewEvidence) => {
    const previewUrl = URL.createObjectURL(file);
    setPending({ tempId: crypto.randomUUID(), caption, previewUrl, phase: 'uploading', progress: 0 });

    try {
      const signed = await signMedia(file);
      const { public_id: publicId } = signed.fields;
      setPending((current) => current && { ...current, publicId });
      await uploadToStorage(file, signed, (progress) => setPending((current) => current && { ...current, progress }));
      setPending((current) => current && { ...current, phase: 'saving', progress: 100 });

      const saved = await createPost({ caption, publicId });
      setPosts((current) => mergePosts(current, [saved]));
    } finally {
      // Batched with the update above, so the saved post replaces the pending one in one render.
      setPending(null);
      URL.revokeObjectURL(previewUrl);
    }
  }, []);

  return { posts, pending, status, retry, submitEvidence };
}
