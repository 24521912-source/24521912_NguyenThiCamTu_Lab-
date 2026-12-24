import type { Types } from 'mongoose';

import type { ContentBase } from './models/base.ts';
import { MODELS } from './models/index.ts';
import { ContentItemSchema, ContentKindSchema } from './schemas.ts';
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

export async function findContent(kind: ContentKind, id: string, withHidden: boolean): Promise<ContentItem | null> {
  const record = await MODELS[kind].findOne(withHidden ? { _id: id } : { _id: id, hidden: false }).lean();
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
    .findOneAndUpdate({ _id: id, authorId, hidden: false }, { $set: changes }, { returnDocument: 'after', runValidators: true })
    .lean();
  return record && toItem(kind, record);
}

/** E11000 on the request index. A violation of any other unique index is a real error. */
export function isDuplicateRequest(error: unknown): boolean {
  const { code, keyPattern } = (error ?? {}) as { code?: unknown; keyPattern?: Record<string, unknown> };
  return code === 11000 && keyPattern?.clientRequestId !== undefined;
}

export interface Decision {
  operationId: string;
  sequence: number;
  hidden: boolean;
}

/**
 * Applies a moderation decision in one atomic update. The sequence in the filter keeps an
 * older decision from replacing a newer one, and makes repeating a decision harmless.
 */
export async function applyDecision(
  kind: ContentKind,
  id: string,
  { operationId, sequence, hidden }: Decision,
): Promise<'applied' | 'superseded' | 'target_not_found'> {
  const { matchedCount } = await MODELS[kind].updateOne(
    { _id: id, moderationSequence: { $lt: sequence } },
    { $set: { hidden, moderationOperationId: operationId, moderationSequence: sequence } },
  );
  if (matchedCount > 0) return 'applied';

  const current = await MODELS[kind].findById(id).lean();
  if (!current) return 'target_not_found';
  return current.moderationOperationId === operationId ? 'applied' : 'superseded';
}

/** The newest visible entries of all kinds together. */
export async function listFeed(limit = 50): Promise<ContentItem[]> {
  const lists = await Promise.all(
    ContentKindSchema.options.map(async (kind) => {
      const records = await MODELS[kind].find({ hidden: false }).sort({ createdAt: -1 }).limit(limit).lean();
      return records.map((record) => toItem(kind, record));
    }),
  );
  return lists
    .flat()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}
