import { mongo } from 'mongoose';

interface Position {
  _id: 'feed';
  /** Where the very first stream started. Used until one event has been published. */
  startAt: mongo.Timestamp;
  resumeToken?: mongo.ResumeToken;
}

const positions = (db: mongo.Db) => db.collection<Position>('feed_stream_position');

/** Where the stream must continue. Without a stored position it begins now, and that is stored. */
export async function loadPosition(
  db: mongo.Db,
): Promise<{ resumeAfter: mongo.ResumeToken } | { startAtOperationTime: mongo.Timestamp }> {
  let position = await positions(db).findOne({ _id: 'feed' });
  if (!position) {
    // The start is inclusive, so the next tick keeps the latest existing write out.
    const { t, i } = (await db.command({ ping: 1 })).operationTime as mongo.Timestamp;
    position = { _id: 'feed', startAt: new mongo.Timestamp({ t, i: i + 1 }) };
    await positions(db).insertOne(position);
  }
  return position.resumeToken ? { resumeAfter: position.resumeToken } : { startAtOperationTime: position.startAt };
}

export async function saveResumeToken(db: mongo.Db, resumeToken: mongo.ResumeToken): Promise<void> {
  await positions(db).updateOne({ _id: 'feed' }, { $set: { resumeToken } });
}

/** The next stream begins at the present. */
export async function forgetPosition(db: mongo.Db): Promise<void> {
  await positions(db).deleteOne({ _id: 'feed' });
}
