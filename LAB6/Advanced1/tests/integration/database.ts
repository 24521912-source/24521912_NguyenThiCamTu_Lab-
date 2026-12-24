import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, beforeEach } from 'vitest';

import { connectDatabase, disconnectDatabase } from '../../src/server/config/database.ts';
import { Post } from '../../src/server/models/Post.ts';

/** Starts a real, temporary mongod and connects the application to it. */
export function useTestDatabase() {
  let mongod: MongoMemoryServer | undefined;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri());
  });

  beforeEach(async () => {
    await Post.deleteMany();
  });

  afterAll(async () => {
    await disconnectDatabase();
    await mongod?.stop();
  });
}
