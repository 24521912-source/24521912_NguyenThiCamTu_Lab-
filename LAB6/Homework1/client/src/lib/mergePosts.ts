import type { Post } from '@lab6-hw1/contracts';

/**
 * Adds unknown posts and keeps the feed newest first. Every source (initial fetch, POST
 * response, realtime event) goes through here, so their arrival order does not matter.
 */
export function mergePosts(current: Post[], incoming: Post[]): Post[] {
  const byId = new Map(current.map((post) => [post._id, post]));
  for (const post of incoming) {
    if (!byId.has(post._id)) byId.set(post._id, post);
  }
  if (byId.size === current.length) return current;

  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
