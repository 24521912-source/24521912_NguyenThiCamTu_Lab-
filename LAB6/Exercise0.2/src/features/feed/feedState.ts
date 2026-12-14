import type { Post } from './post.schema';

/**
 * Insert-only delta merge: prepends a new post and ignores a known `_id`.
 * Returns the same array for duplicates so React can skip the re-render.
 */
export function prependPost(prev: Post[], doc: Post): Post[] {
  return prev.some((post) => post._id === doc._id) ? prev : [doc, ...prev];
}

/**
 * Merges the initial collection behind posts already accepted from deltas or
 * submissions, so a late initial response can never wipe them out.
 */
export function mergeInitialPosts(prev: Post[], initial: Post[]): Post[] {
  const seen = new Set(prev.map((post) => post._id));
  const additions: Post[] = [];

  for (const post of initial) {
    if (seen.has(post._id)) continue;
    seen.add(post._id);
    additions.push(post);
  }

  return additions.length === 0 ? prev : [...prev, ...additions];
}
