import { setTimeout as sleep } from 'node:timers/promises';

import type { mongo } from 'mongoose';

import { ContentKindSchema } from '../content/schemas.ts';
import { toFeedEvent } from './eventSchema.ts';
import type { ContentChange, FeedEvent } from './eventSchema.ts';
import { forgetPosition, loadPosition, saveResumeToken } from './resumeTokenStore.ts';

const PIPELINE = [
  {
    $match: {
      operationType: { $in: ['insert', 'update', 'replace', 'delete'] },
      'ns.coll': { $in: ContentKindSchema.options },
    },
  },
];

/** The oplog no longer reaches back to the stored position (ChangeStreamHistoryLost). */
const HISTORY_LOST = 286;

let running = false;

/**
 * The conversion depends only on the document, so any error would repeat forever and block
 * the stream. Such a document is reported and skipped.
 */
function toFeedEventOrNull(change: ContentChange): FeedEvent | null {
  try {
    return toFeedEvent(change);
  } catch {
    console.error('Skipped an invalid content document:', change.documentKey._id);
    return null;
  }
}

/**
 * Publishes every content change in order. The position is saved only after publishing, so
 * after a failure the same event is sent again with the same ID, and none is left out.
 * Returns the function that stops the stream.
 */
export function startFeedStream(
  db: mongo.Db,
  publish: (event: FeedEvent) => Promise<void>,
  // ponytail: fixed delay. Use a growing one if a provider outage causes too many attempts.
  retryDelayMs = 2_000,
): () => Promise<void> {
  if (running) throw new Error('The feed stream is already running in this process.');
  running = true;

  const stopping = new AbortController();
  let stream: mongo.ChangeStream<mongo.BSON.Document, ContentChange> | undefined;

  async function forwardChanges() {
    const position = await loadPosition(db);
    if (stopping.signal.aborted) return;
    stream = db.watch<mongo.BSON.Document, ContentChange>(PIPELINE, { fullDocument: 'updateLookup', ...position });
    try {
      for await (const change of stream) {
        const event = toFeedEventOrNull(change);
        if (event) await publish(event);
        await saveResumeToken(db, change._id);
      }
    } finally {
      await stream.close();
    }
  }

  async function run() {
    while (!stopping.signal.aborted) {
      try {
        await forwardChanges();
      } catch (error: unknown) {
        if (stopping.signal.aborted) break;
        // Only the message: provider errors can contain the signed request URL.
        console.error('Feed stream interrupted:', error instanceof Error ? error.message : 'unknown error');
        if ((error as { code?: unknown }).code === HISTORY_LOST) {
          console.error('Some changes can no longer be read. Clients see them after they reload the feed.');
          await forgetPosition(db).catch(() => {});
        }
      }
      await sleep(retryDelayMs, undefined, { signal: stopping.signal }).catch(() => {});
    }
  }
  const finished = run();

  return async () => {
    stopping.abort();
    await stream?.close();
    await finished;
    running = false;
  };
}
