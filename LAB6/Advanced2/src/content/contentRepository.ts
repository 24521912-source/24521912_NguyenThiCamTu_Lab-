import type { Types } from 'mongoose';

import type { ContentBase } from './models/base.ts';
import { MODELS } from './models/index.ts';
import { ContentItemSchema } from './schemas.ts';
import type { ContentItem, ContentKind } from './schemas.ts';

export type ContentRecord = ContentBase & { _id: Types.ObjectId };

export function toItem(kind: ContentKind, record: ContentRecord): ContentItem {
  return ContentItemSchema.parse({
    ...record,
    kind,
    id: String(record._id),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  });
}

/** Rejects with a duplicate key error if the author has already sent this request. */
export async function insertContent(
  kind: ContentKind,
  document: Pick<ContentBase, 'authorId' | 'clientRequestId'>,
): Promise<ContentItem> {
  return toItem(kind, (await MODELS[kind].create(document)).toObject());
}

export async function findByRequest(kind: ContentKind, authorId: string, clientRequestId: string): Promise<ContentItem> {
  return toItem(kind, await MODELS[kind].findOne({ authorId, clientRequestId }).orFail().lean());
}

export async function findContent(kind: ContentKind, id: string): Promise<ContentItem | null> {
  const record = await MODELS[kind].findById(id).lean();
  return record && toItem(kind, record);
}

/** The author is part of the filter, so another user's document can never match. */
export async function updateOwnContent(
  kind: ContentKind,
  id: string,
  authorId: string,
  changes: object,
): Promise<ContentItem | null> {
  const record = await MODELS[kind]
    .findOneAndUpdate({ _id: id, authorId }, { $set: changes }, { returnDocument: 'after', runValidators: true })
    .lean();
  return record && toItem(kind, record);
}

/** E11000 on the request index. A violation of any other unique index is a real error. */
export function isDuplicateRequest(error: unknown): boolean {
  const { code, keyPattern } = (error ?? {}) as { code?: unknown; keyPattern?: Record<string, unknown> };
  return code === 11000 && keyPattern?.clientRequestId !== undefined;
}
