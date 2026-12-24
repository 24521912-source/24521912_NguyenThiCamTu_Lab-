import { isEquivalentPayload, PostSchema } from '../../shared/post.schema.ts';
import type { CreatePostRequest, Post as PostDto } from '../../shared/post.schema.ts';
import type { AuthenticatedUser } from '../auth/auth.types.ts';
import { Post } from '../models/Post.ts';
import type { PostRecord } from '../models/Post.ts';
import { isDuplicateRequest, RequestConflictError } from './post.errors.ts';

const FEED_LIMIT = 50;

/** Parsing drops internal fields such as __v and guarantees the shared contract. */
function toDto(record: PostRecord): PostDto {
  return PostSchema.parse({ ...record, id: String(record._id), createdAt: record.createdAt.toISOString() });
}

/**
 * Inserts first and lets the unique index decide the winner. A lookup before the insert
 * would let two concurrent requests both find nothing.
 */
export async function createPost(
  user: AuthenticatedUser,
  { clientRequestId, content }: CreatePostRequest,
): Promise<{ post: PostDto; created: boolean }> {
  try {
    const saved = await Post.create({ ownerUid: user.uid, clientRequestId, authorName: user.name, content });
    return { post: toDto(saved.toObject()), created: true };
  } catch (error: unknown) {
    if (!isDuplicateRequest(error)) throw error;
  }

  const original = await Post.findOne({ ownerUid: user.uid, clientRequestId }).orFail().lean();
  // Content never changes after creation, so the stored post still shows the original payload.
  if (!isEquivalentPayload(original, { content })) throw new RequestConflictError();
  return { post: toDto(original), created: false };
}

/** The newest posts of one user. */
export async function listPosts(ownerUid: string): Promise<PostDto[]> {
  const records = await Post.find({ ownerUid }).sort({ createdAt: -1, _id: -1 }).limit(FEED_LIMIT).lean();
  return records.map(toDto);
}
