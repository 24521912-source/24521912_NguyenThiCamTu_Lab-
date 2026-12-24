import type { Post } from '@lab6-hw1/contracts';
import { useCallback, useEffect, useState } from 'react';

import { signMedia } from '../api/media';
import { createPost, fetchPosts } from '../api/posts';
import { uploadToStorage } from '../lib/upload';

export type FeedStatus = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

export interface NewEvidence {
  file: File;
  caption: string;
}

/** Shown in the feed right after submitting, clearly marked as not published. */
export interface PendingPost {
  tempId: string;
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

  /** Rejects when any step fails; the pending post is then rolled back. */
  const submitEvidence = useCallback(async ({ file, caption }: NewEvidence) => {
    const previewUrl = URL.createObjectURL(file);
    setPending({ tempId: crypto.randomUUID(), caption, previewUrl, phase: 'uploading', progress: 0 });

    try {
      const signed = await signMedia(file);
      await uploadToStorage(file, signed, (progress) => setPending((current) => current && { ...current, progress }));
      setPending((current) => current && { ...current, phase: 'saving', progress: 100 });

      const saved = await createPost({ caption, publicId: signed.fields.public_id });
      setPosts((current) => [saved, ...current]);
    } finally {
      // Batched with the update above, so the saved post replaces the pending one in one render.
      setPending(null);
      URL.revokeObjectURL(previewUrl);
    }
  }, []);

  return { posts, pending, status, retry, submitEvidence };
}
