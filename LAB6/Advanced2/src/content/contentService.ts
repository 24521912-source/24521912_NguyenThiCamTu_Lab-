import { HttpError } from '../http/errors.ts';
import {
  findByRequest,
  findContent,
  insertContent,
  isDuplicateRequest,
  updateOwnContent,
} from './contentRepository.ts';
import type { ContentItem, ContentKind } from './schemas.ts';

const notFound = () => new HttpError(404, 'content_not_found', 'This content does not exist.');

/**
 * Inserts first and lets the unique index decide. A lookup before the insert would let two
 * concurrent requests both find nothing.
 */
export async function createContent(
  kind: ContentKind,
  authorId: string,
  clientRequestId: string,
  payload: object,
): Promise<{ item: ContentItem; created: boolean }> {
  try {
    // The author comes last, so no payload field could ever replace it.
    return { item: await insertContent(kind, { ...payload, clientRequestId, authorId }), created: true };
  } catch (error: unknown) {
    if (!isDuplicateRequest(error)) throw error;
    return { item: await findByRequest(kind, authorId, clientRequestId), created: false };
  }
}

/** Hidden content does not exist for readers who may not moderate it. */
export async function readContent(kind: ContentKind, id: string, withHidden = false): Promise<ContentItem> {
  const item = await findContent(kind, id, withHidden);
  if (!item) throw notFound();
  return item;
}

export async function editContent(
  kind: ContentKind,
  id: string,
  authorId: string,
  changes: object,
): Promise<ContentItem> {
  const item = await updateOwnContent(kind, id, authorId, changes);
  if (item) return item;

  await readContent(kind, id);
  throw new HttpError(403, 'not_the_author', 'You can only edit your own content.');
}
