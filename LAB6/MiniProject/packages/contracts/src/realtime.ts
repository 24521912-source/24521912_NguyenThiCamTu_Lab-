import { z } from 'zod';

import { petitionSchema, postSchema, reelSchema, streakSchema } from './evidence.ts';
import { idSchema, matchSchema, reactionSchema, standingsSnapshotSchema, timestampSchema } from './football.ts';

/** Public Pusher channel and event. Every record on it is also public through the API. */
export const PULSE_CHANNEL = 's3t-pulse';
export const DELTA_EVENT = 'delta';

/** When the database committed the change. */
const committedAt = timestampSchema;

/** One canonical change, published from the MongoDB Change Stream. */
export const deltaSchema = z.discriminatedUnion('entity', [
  z.object({ entity: z.literal('post'), committedAt, record: postSchema }),
  z.object({ entity: z.literal('post-removed'), committedAt, id: idSchema }),
  z.object({ entity: z.literal('reel'), committedAt, record: reelSchema }),
  z.object({ entity: z.literal('petition'), committedAt, record: petitionSchema }),
  z.object({ entity: z.literal('match'), committedAt, record: matchSchema }),
  z.object({ entity: z.literal('standings'), committedAt, record: standingsSnapshotSchema }),
  z.object({ entity: z.literal('reaction'), committedAt, record: reactionSchema }),
  z.object({ entity: z.literal('streak'), committedAt, record: streakSchema }),
]);
export type Delta = z.infer<typeof deltaSchema>;
