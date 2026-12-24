import { setTimeout as delay } from 'node:timers/promises';

import {
  DELTA_EVENT,
  deltaSchema,
  matchSchema,
  petitionSchema,
  postSchema,
  PULSE_CHANNEL,
  reactionSchema,
  reelSchema,
  standingsSnapshotSchema,
  streakSchema,
} from '@s3t/contracts';
import type { Delta } from '@s3t/contracts';
import mongoose from 'mongoose';
import Pusher from 'pusher';

import { MatchModel, PetitionModel, PostModel, ReactionModel, ReelModel, StandingsModel, StreakModel, toDto } from './models.ts';

/** Sends canonical changes to every open page, in order. */
export type PublishDeltas = (deltas: Delta[]) => Promise<void>;

/** Pusher accepts at most ten events in one batch request. */
const BATCH_SIZE = 10;
const PUBLISH_ATTEMPTS = 3;
const RETRY_MS = 500;
/** The resume point is no longer in the oplog, so the stream can only start again from now. */
const HISTORY_LOST = 286;

const SOURCES = [
  { entity: 'post', model: PostModel, schema: postSchema },
  { entity: 'reel', model: ReelModel, schema: reelSchema },
  { entity: 'petition', model: PetitionModel, schema: petitionSchema },
  { entity: 'match', model: MatchModel, schema: matchSchema },
  { entity: 'standings', model: StandingsModel, schema: standingsSnapshotSchema },
  { entity: 'reaction', model: ReactionModel, schema: reactionSchema },
  { entity: 'streak', model: StreakModel, schema: streakSchema },
] as const;
const sourceOf = new Map(SOURCES.map((source) => [source.model.collection.collectionName, source]));

export interface PusherCredentials {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function createPusherPublisher(credentials: PusherCredentials): PublishDeltas {
  const pusher = new Pusher({ ...credentials, useTLS: true, timeout: 5_000 });
  return async (deltas) => {
    await pusher.triggerBatch(deltas.map((delta) => ({ channel: PULSE_CHANNEL, name: DELTA_EVENT, data: delta })));
  };
}

const describe = (error: unknown) => (error instanceof Error ? error.message : 'unknown error');

/** Turns a database change into a public delta. Returns null for a change that has no public meaning. */
function toDelta(change: mongoose.mongo.ChangeStreamDocument): Delta | null {
  if (!('ns' in change) || !('coll' in change.ns)) return null;
  const source = sourceOf.get(change.ns.coll ?? '');
  const committedAt = (change.wallTime ?? new Date()).toISOString();

  if (change.operationType === 'delete') {
    if (source?.entity !== 'post') return null;
    return deltaSchema.parse({ entity: 'post-removed', committedAt, id: String(change.documentKey._id) });
  }
  // The looked-up document is missing when it was deleted right after the change.
  if (!source || !('fullDocument' in change) || !change.fullDocument) return null;
  return deltaSchema.parse({ entity: source.entity, committedAt, record: toDto(source.schema, change.fullDocument) });
}

export interface ChangeFeed {
  close(): Promise<void>;
}

/**
 * Follows the MongoDB Change Stream and publishes every committed public change.
 *
 * ponytail: the resume point lives in memory and one process publishes. Pages reload the
 * snapshot when they reconnect, so a restart loses nothing. Store the point and elect one
 * publisher before running several API instances.
 */
export async function startChangeFeed(publish: PublishDeltas): Promise<ChangeFeed> {
  const queue: Delta[] = [];
  let publishing: Promise<void> | null = null;
  let resumeAfter: unknown;
  let closed = false;

  const { db } = mongoose.connection;
  if (!db) throw new Error('Connect to the database before following its changes.');
  const open = () =>
    db.watch([{ $match: { 'ns.coll': { $in: [...sourceOf.keys()] } } }], {
      fullDocument: 'updateLookup',
      ...(resumeAfter ? { resumeAfter } : {}),
    });

  /** While one request is under way, later changes collect and leave as the next batch. */
  async function drain() {
    while (queue.length > 0) {
      const batch = queue.splice(0, BATCH_SIZE);
      for (let attempt = 1; ; attempt += 1) {
        try {
          await publish(batch);
          break;
        } catch (error: unknown) {
          // Only the message: Pusher errors also contain the signed request URL.
          console.error('Realtime publish failed:', describe(error));
          if (attempt === PUBLISH_ATTEMPTS || closed) break;
          await delay(RETRY_MS * attempt);
        }
      }
    }
    publishing = null;
  }

  function handle(change: mongoose.mongo.ChangeStreamDocument) {
    resumeAfter = change._id;
    try {
      const delta = toDelta(change);
      if (!delta) return;
      queue.push(delta);
      publishing ??= drain();
    } catch (error: unknown) {
      console.error('A stored record does not match its public contract:', describe(error));
    }
  }

  let stream = open();
  // Changes made after this call are seen, because the server-side cursor exists now.
  await stream.tryNext().then((change) => change && handle(change));

  const running = (async () => {
    while (!closed) {
      try {
        for await (const change of stream) {
          handle(change);
        }
      } catch (error: unknown) {
        if (closed) return;
        console.error('Change Stream interrupted:', describe(error));
        if ((error as { code?: unknown } | null)?.code === HISTORY_LOST) resumeAfter = undefined;
        await stream.close().catch(() => {});
        await delay(RETRY_MS);
        if (!closed) stream = open();
      }
    }
  })();

  return {
    async close() {
      closed = true;
      await stream.close();
      await running;
      await publishing;
    },
  };
}
