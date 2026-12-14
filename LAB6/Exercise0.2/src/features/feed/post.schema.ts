import { z } from 'zod';

/** Post contract shared by the initial load, the submit response and Pusher deltas. */
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
});

export type Post = z.infer<typeof PostSchema>;

/**
 * Parses an untrusted collection. A non-array payload is rejected; individual
 * invalid items are dropped so one bad record cannot corrupt the whole feed.
 */
export function parsePostList(data: unknown): Post[] {
  if (!Array.isArray(data)) {
    throw new Error('The server returned invalid post data.');
  }

  const posts: Post[] = [];
  for (const item of data) {
    const parsed = PostSchema.safeParse(item);
    if (parsed.success) posts.push(parsed.data);
  }
  return posts;
}
