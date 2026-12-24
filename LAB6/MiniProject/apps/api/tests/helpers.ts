import type { Post } from '@s3t/contracts';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach } from 'vitest';

import { createApp } from '../src/app.ts';
import type { AppDeps } from '../src/app.ts';
import { connectDatabase, disconnectDatabase } from '../src/database.ts';
import { PostModel } from '../src/models.ts';

export const CLIENT_ORIGIN = 'http://localhost:5273';

/** Fake identity provider: `alice-token` proves alice-uid. mod-uid is the only moderator. */
export const verifyToken: AppDeps['verifyToken'] = async (token) => {
  const name = /^([a-z0-9]+)-token$/.exec(token)?.[1];
  if (!name) throw new Error('internal verifier detail');
  return { uid: `${name}-uid`, name };
};

export function createTestApp(deps: Partial<AppDeps> = {}) {
  return createApp({ clientOrigin: CLIENT_ORIGIN, verifyToken, moderatorUids: new Set(['mod-uid']), media: null, ...deps });
}

export const bearer = (name: string) => ({ Authorization: `Bearer ${name}-token` });

/** A real temporary replica set, emptied before every test. */
export function useDatabase() {
  let replicaSet: MongoMemoryReplSet;
  beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({ replSet: { storageEngine: 'wiredTiger' } });
    await connectDatabase(replicaSet.getUri('test'));
  }, 120_000);
  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
  });
  afterAll(async () => {
    await disconnectDatabase();
    await replicaSet?.stop();
  });
}

export async function savePost(change: Partial<Post> = {}): Promise<string> {
  const saved = await PostModel.create({
    authorUid: 'alice-uid',
    authorName: 'alice',
    caption: 'A stored post',
    imageAlt: 'A staircase',
    imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/a.png',
    clientRequestId: crypto.randomUUID(),
    ...change,
  });
  return String(saved._id);
}
