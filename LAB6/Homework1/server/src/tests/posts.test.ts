import { FeedResponseSchema, MAX_UPLOAD_BYTES, PostSchema } from '@lab6-hw1/contracts';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Post } from '../models/Post.js';
import { createCloudinaryMediaService } from '../services/media.js';
import type { MediaService, StoredAsset } from '../services/media.js';
import type { PublishPost } from '../services/realtime.js';
import { createFakeMedia, createTestApp } from './helpers.js';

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

const app = createTestApp();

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

describe('POST /api/v2/posts', () => {
  // The real signer produces the asset IDs, so ownership is tested end to end.
  const signer = createCloudinaryMediaService({ cloudName: 'demo', apiKey: '1', apiSecret: 's' });

  function setup(change: Partial<StoredAsset> = {}, override: Partial<MediaService> = {}) {
    const { media, assets } = createFakeMedia();
    const publicId = signer.createUpload('alice-uid').fields.public_id;
    assets.set(publicId, {
      url: `https://res.cloudinary.com/demo/image/upload/v1/${publicId}.png`,
      format: 'png',
      bytes: 1024,
      ...change,
    });
    const publishPost = vi.fn<PublishPost>().mockResolvedValue();
    const api = createTestApp({ media: { ...media, ...override }, publishPost });
    const post = (body: object, token = 'alice-token') =>
      request(api).post('/api/v2/posts').set('Authorization', `Bearer ${token}`).send(body);
    return { api, assets, publicId, post, publishPost };
  }

  it('saves the verified asset under the token identity, then publishes and returns the canonical post', async () => {
    const { post, publicId, assets, api, publishPost } = setup();
    const res = await post({ caption: '  What I saw  ', publicId });

    expect(res.status).toBe(201);
    const saved = PostSchema.parse(res.body);
    expect(saved).toMatchObject({
      authorUid: 'alice-uid',
      username: 'alice',
      caption: 'What I saw',
      mediaUrl: assets.get(publicId)?.url,
    });
    expect((await request(api).get('/api/v2/posts')).body).toEqual([res.body]);
    expect(publishPost).toHaveBeenCalledExactlyOnceWith(res.body);
  });

  it('returns 401 without valid authentication', async () => {
    const { api, post, publicId } = setup();
    expect((await request(api).post('/api/v2/posts').send({ caption: 'x', publicId })).status).toBe(401);
    expect((await post({ caption: 'x', publicId }, 'forged')).status).toBe(401);
    expect(await Post.countDocuments()).toBe(0);
  });

  it.each([
    ['an empty caption', { caption: '  ' }],
    ['a missing asset', { publicId: undefined }],
    ['a client-supplied author', { authorUid: 'mallory' }],
    ['a client-supplied URL', { mediaUrl: 'https://evil.test/a.png' }],
    ['a client-supplied timestamp', { createdAt: '2020-01-01T00:00:00.000Z' }],
    ['an ID outside the user folder', { publicId: 'evidence-feed/other/x' }],
  ])('returns 400 for %s', async (_label, change) => {
    const { post, publicId } = setup();
    expect((await post({ caption: 'x', publicId, ...change })).status).toBe(400);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('returns 400 for an asset uploaded by another user', async () => {
    const { post, publicId } = setup();
    expect((await post({ caption: 'x', publicId }, 'bob-token')).status).toBe(400);
  });

  it('returns 400 when nothing was uploaded', async () => {
    const { post, publicId, assets } = setup();
    assets.clear();
    expect((await post({ caption: 'x', publicId })).status).toBe(400);
  });

  it.each([
    ['is too large', { bytes: MAX_UPLOAD_BYTES + 1 }],
    ['is empty', { bytes: 0 }],
    ['has another format', { format: 'svg' }],
    ['is delivered from another origin', { url: 'https://evil.test/a.png' }],
    ['is delivered from another cloud', { url: 'https://res.cloudinary.com/other/image/upload/a.png' }],
  ])('returns 400 when the stored file %s', async (_label, change) => {
    const { post, publicId } = setup(change);
    expect((await post({ caption: 'x', publicId })).status).toBe(400);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('returns 409 when the same asset is posted twice', async () => {
    const { post, publicId } = setup();
    const statuses = (await Promise.all([1, 2].map((n) => post({ caption: `x${n}`, publicId })))).map((r) => r.status);
    expect(statuses.sort()).toEqual([201, 409]);
    expect(await Post.countDocuments()).toBe(1);
  });

  it('returns a generic 502 when the provider fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { post, publicId } = setup({}, { findAsset: () => Promise.reject(new Error('provider detail')) });
    const res = await post({ caption: 'x', publicId });
    expect(res.status).toBe(502);
    expect(res.text).not.toContain('provider detail');
  });

  it('returns a generic 500 when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(Post, 'create').mockRejectedValue(new Error('mongodb://secret'));
    const { post, publicId, publishPost } = setup();
    const res = await post({ caption: 'x', publicId });
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
    expect(publishPost).not.toHaveBeenCalled();
  });
});
