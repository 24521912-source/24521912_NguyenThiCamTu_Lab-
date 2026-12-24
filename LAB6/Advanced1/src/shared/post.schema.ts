import { z } from 'zod';

export const MAX_CONTENT_LENGTH = 500;

const ContentSchema = z
  .string()
  .trim()
  .min(1, 'Write something before posting.')
  .max(MAX_CONTENT_LENGTH, `Keep the post within ${MAX_CONTENT_LENGTH} characters.`);

/** Lower-cased so that two spellings of one UUID cannot bypass the unique index. */
export const ClientRequestIdSchema = z.uuid().toLowerCase();

/** What the user intends to publish. It never changes between retries. */
export const PostPayloadSchema = z.strictObject({ content: ContentSchema });
export type PostPayload = z.infer<typeof PostPayloadSchema>;

/** POST /api/posts. Strict: a client-supplied owner is rejected, not ignored. */
export const CreatePostRequestSchema = PostPayloadSchema.extend({ clientRequestId: ClientRequestIdSchema });
export type CreatePostRequest = z.infer<typeof CreatePostRequestSchema>;

/** Canonical record: the same shape in REST responses, realtime events and client state. */
export const PostSchema = z.object({
  id: z.string().min(1),
  clientRequestId: ClientRequestIdSchema,
  ownerUid: z.string().min(1),
  authorName: z.string().min(1),
  content: ContentSchema,
  /** Starts at 1 and grows with every stored change; decides which copy is newer. */
  revision: z.int().positive(),
  createdAt: z.iso.datetime(),
});
export type Post = z.infer<typeof PostSchema>;

/** GET /api/posts */
export const PostListSchema = z.array(PostSchema);

/** Both sides are already normalized by the schemas above. */
export function isEquivalentPayload(a: PostPayload, b: PostPayload): boolean {
  return a.content === b.content;
}
