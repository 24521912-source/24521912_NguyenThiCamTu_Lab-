import type { Post } from '../../shared/post.schema.ts';

const newestFirst = (a: Post, b: Post) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

/**
 * The only way canonical records enter client state, whether they come from the initial
 * load, a REST response or a realtime event. Records are matched by server ID and by
 * request ID, and only a higher revision replaces a known one, so neither arrival order
 * nor repetition changes the result. Nothing is ever dropped because a snapshot lacks it.
 */
export function reconcile(current: readonly Post[], incoming: readonly Post[]): readonly Post[] {
  const merged = [...current];
  let changed = false;

  // ponytail: linear lookup is fine for a feed of about 50 posts; use a Map if it grows.
  for (const post of incoming) {
    const index = merged.findIndex(
      (known) => known.id === post.id || known.clientRequestId === post.clientRequestId,
    );
    const known = merged[index];

    if (!known) merged.push(post);
    else if (post.revision > known.revision) merged[index] = post;
    else continue;
    changed = true;
  }

  return changed ? merged.sort(newestFirst) : current;
}
