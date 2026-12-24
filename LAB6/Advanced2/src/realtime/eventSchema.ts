import type { mongo } from 'mongoose';
import { z } from 'zod';

import { toItem } from '../content/contentRepository.ts';
import type { ContentRecord } from '../content/contentRepository.ts';
import { ContentItemSchema, ContentKindSchema } from '../content/schemas.ts';

/** Private, because reading the feed needs the feed:read permission. */
export const FEED_CHANNEL = 'private-feed';
export const FEED_EVENT = 'feed.changed';

const eventId = z.string().min(1);

/** Clients keep the entry with the newest `updatedAt`, so repeated or late events are harmless. */
export const FeedEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('upsert'), eventId, item: ContentItemSchema }),
  z.strictObject({
    type: z.literal('remove'),
    eventId,
    kind: ContentKindSchema,
    id: z.string(),
    updatedAt: z.iso.datetime(),
  }),
]);
export type FeedEvent = z.infer<typeof FeedEventSchema>;

export type ContentChange =
  | mongo.ChangeStreamInsertDocument
  | mongo.ChangeStreamUpdateDocument
  | mongo.ChangeStreamReplaceDocument
  | mongo.ChangeStreamDeleteDocument;

/** Throws if the document does not have the expected shape. */
export function toFeedEvent(change: ContentChange): FeedEvent {
  const kind = ContentKindSchema.parse(change.ns.coll);
  // The position of the change in the oplog: the same change always has the same ID.
  const eventId = String((change._id as { _data?: unknown })._data);
  // For updates this is the current document, or null if it has been deleted since.
  const record = change.operationType === 'delete' ? null : (change.fullDocument as ContentRecord | null | undefined);

  if (!record || record.hidden) {
    const updatedAt = record?.updatedAt ?? change.wallTime ?? new Date();
    const id = String(change.documentKey._id);
    return FeedEventSchema.parse({ type: 'remove', eventId, kind, id, updatedAt: updatedAt.toISOString() });
  }
  return FeedEventSchema.parse({ type: 'upsert', eventId, item: toItem(kind, record) });
}
