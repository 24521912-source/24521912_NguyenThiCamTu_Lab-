import { FeedResponseSchema } from '@lab6-hw1/contracts';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Post } from '../models/Post.js';

// A real mongod process with throwaway storage, so sorting and indexes are genuine.
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDatabase(mongo.getUri());
}, 120_000);

afterAll(async () => {
  await disconnectDatabase();
  await mongo?.stop();
});

beforeEach(async () => {
  await Post.deleteMany({});
});

const app = createApp({ clientOrigin: 'http://localhost:5173' });

const record = (n: number) => ({
  authorUid: 'alice-uid',
  username: 'alice',
  caption: `Caption ${n}`,
  mediaUrl: `https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/a/${n}.png`,
});

describe('Post model', () => {
  it('has the feed, author and one-post-per-asset indexes', async () => {
    const keys = (await Post.collection.indexes()).map((index) => [index.key, Boolean(index.unique)]);

    expect(keys).toContainEqual([{ createdAt: -1 }, false]);
    expect(keys).toContainEqual([{ authorUid: 1 }, false]);
    expect(keys).toContainEqual([{ mediaUrl: 1 }, true]);
  });

  it('sets timestamps and requires every field', async () => {
    expect((await Post.create(record(1))).createdAt).toBeInstanceOf(Date);
    await expect(Post.create({ caption: 'only a caption' })).rejects.toThrow(/authorUid/);
  });
});

describe('GET /api/v2/posts', () => {
  it('returns an empty feed without authentication', async () => {
    const res = await request(app).get('/api/v2/posts');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('returns the 20 newest canonical posts, newest first', async () => {
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    // Inserted out of order to prove the endpoint sorts.
    for (const n of [...Array(22).keys()].reverse()) {
      await Post.create([{ ...record(n), createdAt: new Date(base + n * 1000) }], { timestamps: false });
    }

    const res = await request(app).get('/api/v2/posts');
    const posts = FeedResponseSchema.parse(res.body);

    expect(posts.map((post) => post.caption)).toEqual([...Array(20).keys()].map((i) => `Caption ${21 - i}`));
    expect(Object.keys(res.body[0]).sort()).toEqual(
      ['_id', 'authorUid', 'caption', 'createdAt', 'mediaUrl', 'username'].sort(),
    );
  });

  it('answers a database error with a generic 500', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(Post, 'find').mockImplementation(() => {
      throw new Error('mongodb://user:password@host failed');
    });

    const res = await request(app).get('/api/v2/posts');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
    expect(log).toHaveBeenCalledOnce();
  });
});
