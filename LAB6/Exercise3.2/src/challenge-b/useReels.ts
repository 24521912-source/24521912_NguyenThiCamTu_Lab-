import { useCallback, useEffect, useState } from 'react';
import type { Reel, ReelChannel } from './reel.types.ts';

/** Prepends a reel unless one with the same _id is already present. */
export function mergeReel(prev: readonly Reel[], reel: Reel): readonly Reel[] {
  // Returning the same array on a duplicate lets React skip the re-render.
  return prev.some((p) => p._id === reel._id) ? prev : [reel, ...prev];
}

/** Fixed hook: every update reads the latest state through a functional updater and dedupes by _id. */
export function useReels(channel: ReelChannel, initial: readonly Reel[] = []) {
  const [reels, setReels] = useState<readonly Reel[]>(initial);

  useEffect(() => channel.subscribe((reel) => setReels((prev) => mergeReel(prev, reel))), [channel]);

  const addOptimistic = useCallback((reel: Reel) => setReels((prev) => mergeReel(prev, reel)), []);

  return { reels, addOptimistic };
}

/**
 * PLANTED INTERVIEW DEFECT (Challenge B fixture), kept only to reproduce the race in tests.
 * - The event handler never dedupes, so the server echo of an optimistic post renders a duplicate card.
 * - `addOptimistic` closes over the render's `reels`, so two updates in one batch overwrite each other.
 */
export function useReelsUnsafe(channel: ReelChannel, initial: readonly Reel[] = []) {
  const [reels, setReels] = useState<readonly Reel[]>(initial);

  useEffect(() => channel.subscribe((reel) => setReels((prev) => [reel, ...prev])), [channel]);

  const addOptimistic = (reel: Reel) => setReels([reel, ...reels]);

  return { reels, addOptimistic };
}
