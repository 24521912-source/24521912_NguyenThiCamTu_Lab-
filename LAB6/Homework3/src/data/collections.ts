import { matchSchema, reactionStorySchema, standingsSnapshotSchema } from '../domain/schemas.ts';

/** Parent document of every collection used by the dashboard. */
export const TRACKER_PATH = 'trackers/man-dan-fc';

export const collectionSchemas = {
  matches: matchSchema,
  standings: standingsSnapshotSchema,
  reactions: reactionStorySchema,
} as const;

export type CollectionName = keyof typeof collectionSchemas;

export const COLLECTION_NAMES: readonly CollectionName[] = ['matches', 'standings', 'reactions'];
