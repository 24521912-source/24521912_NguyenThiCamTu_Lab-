import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { Post } from '../src/models/Post.js';
import { ALICE, CDN, createTestDeps } from './helpers.js';

// Real mongod (in-memory) for persistence; Firebase and R2 stay mocked via createTestDeps.
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Post.init();
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await Post.deleteMany({});
});

const ALICE_KEY = 'media/alice-uid/0f8fad5b-d9cb-469f-a165-70867728950e.png';
const BOB_KEY = 'media/bob-uid/7c9e6679-7425-40de-944b-e07fc1f90ae7.png';

/** Signs an upload through the real endpoint and marks it as stored, like a completed PUT. */
async function signAndStore(deps: ReturnType<typeof createTestDeps>, app: ReturnType<typeof createApp>) {
  const res = await request(app)
    .post('/api/v2/media/sign')
    .set('Authorization', 'Bearer alice-token')
    .send({ mimeType: 'image/png', size: 2048 });
  const key = String(res.body.publicUrl).slice(`${CDN}/`.length);
  deps.objects.set(key, { contentType: 'image/png', size: 2048 });
  return String(res.body.publicUrl);
}

function setup() {
  const deps = createTestDeps();
  const app = createApp(deps);
  const post = (body: unknown, token: string | null = 'alice-token') => {
    const req = request(app).post('/api/v2/posts');
    if (token) req.set('Authorization', `Bearer ${token}`);
    return req.send(body as object);
  };
  return { deps, app, post };
}

describe('POST /api/v2/posts', () => {
  it('persists metadata for a completed upload with identity from the token', async () => {
    const { deps, app, post } = setup();
    const mediaUrl = await signAndStore(deps, app);

    const res = await post({ caption: '  Evidence photo  ', mediaUrl });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      authorUid: ALICE.uid,
      username: ALICE.username,
      caption: 'Evidence photo',
      mediaUrl,
    });
    expect(res.body._id).toMatch(/^[0-9a-f]{24}$/);
    expect(new Date(res.body.createdAt).toString()).not.toBe('Invalid Date');
  });

  it('stores only metadata fields and no GridFS collections', async () => {
    const { deps, app, post } = setup();
    await post({ caption: 'Hello', mediaUrl: await signAndStore(deps, app) });

    const [raw] = await mongoose.connection.db!.collection('posts').find().toArray();
    expect(Object.keys(raw ?? {}).sort()).toEqual(
      ['__v', '_id', 'authorUid', 'caption', 'createdAt', 'mediaUrl', 'updatedAt', 'username'],
    );
    expect(Object.values(raw ?? {}).some((value) => value instanceof mongoose.mongo.Binary)).toBe(false);

    const collections = (await mongoose.connection.db!.listCollections().toArray()).map((c) => c.name);
    expect(collections).not.toContain('fs.files');
    expect(collections).not.toContain('fs.chunks');
  });

  it.each([
    ['missing token', null],
    ['invalid token', 'forged'],
  ])('rejects a %s with 401', async (_label, token) => {
    const { deps, app, post } = setup();
    const mediaUrl = await signAndStore(deps, app);

    const res = await post({ caption: 'x', mediaUrl }, token);

    expect(res.status).toBe(401);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('ignores any author fields supplied by the client', async () => {
    const { deps, app, post } = setup();
    const mediaUrl = await signAndStore(deps, app);

    const res = await post({ caption: 'x', mediaUrl, authorUid: 'bob-uid', username: 'Bob' });

    expect(res.status).toBe(400);
    expect(await Post.countDocuments()).toBe(0);
  });

  it.each([
    ['an external URL', 'https://evil.example.com/media/alice-uid/0f8fad5b-d9cb-469f-a165-70867728950e.png'],
    ['a look-alike CDN host', `${CDN}.evil.com/${ALICE_KEY}`],
    ['another user prefix', `${CDN}/${BOB_KEY}`],
    ['a non-generated key', `${CDN}/media/alice-uid/avatar.png`],
    ['path traversal', `${CDN}/media/alice-uid/../bob-uid/7c9e6679-7425-40de-944b-e07fc1f90ae7.png`],
    ['a query string', `${CDN}/${ALICE_KEY}?x=1`],
    ['a javascript URL', 'javascript:alert(1)'],
  ])('rejects %s as mediaUrl', async (_label, mediaUrl) => {
    const { deps, post } = setup();
    deps.objects.set(ALICE_KEY, { contentType: 'image/png', size: 10 });
    deps.objects.set(BOB_KEY, { contentType: 'image/png', size: 10 });

    const res = await post({ caption: 'x', mediaUrl });

    expect(res.status).toBe(400);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('rejects a signed URL whose upload never completed', async () => {
    const { post } = setup();

    const res = await post({ caption: 'x', mediaUrl: `${CDN}/${ALICE_KEY}` });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/not found in storage/);
    expect(await Post.countDocuments()).toBe(0);
  });

  it.each([
    ['a non-image content type', { contentType: 'text/html', size: 10 }],
    ['an oversized object', { contentType: 'image/png', size: 5 * 1024 * 1024 + 1 }],
    ['an empty object', { contentType: 'image/png', size: 0 }],
    ['an unknown size', { contentType: 'image/png', size: undefined }],
    ['a Content-Type that differs from the signed key extension', { contentType: 'image/jpeg', size: 10 }],
    ['no Content-Type', { contentType: undefined, size: 10 }],
  ])('rejects a stored object with %s', async (_label, info) => {
    const { deps, post } = setup();
    deps.objects.set(ALICE_KEY, info);

    expect((await post({ caption: 'x', mediaUrl: `${CDN}/${ALICE_KEY}` })).status).toBe(400);
    expect(await Post.countDocuments()).toBe(0);
  });

  it.each([
    ['empty caption', { caption: '   ' }],
    ['caption over 500 characters', { caption: 'a'.repeat(501) }],
    ['missing mediaUrl', { caption: 'x', mediaUrl: undefined }],
  ])('rejects %s', async (_label, body) => {
    const { deps, post } = setup();
    deps.objects.set(ALICE_KEY, { contentType: 'image/png', size: 10 });

    const res = await post({ mediaUrl: `${CDN}/${ALICE_KEY}`, ...body });

    expect(res.status).toBe(400);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('rejects the temporary presigned upload URL as a media reference', async () => {
    const { deps, app, post } = setup();
    await signAndStore(deps, app);
    const uploadUrl: unknown = await deps.storage.createUploadUrl.mock.results[0]?.value;
    expect(uploadUrl).toMatch(/^https:\/\/r2\.test\/media\/alice-uid\/.+\?signed$/);

    const res = await post({ caption: 'x', mediaUrl: uploadUrl });

    expect(res.status).toBe(400);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('stores the URL rebuilt from the verified key', async () => {
    const { deps, app, post } = setup();
    const mediaUrl = await signAndStore(deps, app);

    await post({ caption: 'x', mediaUrl });

    const [saved] = await Post.find().lean();
    expect(saved?.mediaUrl).toBe(mediaUrl);
    expect(saved?.mediaUrl).not.toMatch(/[?#]|X-Amz/);
  });

  it('returns 502 without creating a post when storage verification fails upstream', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { deps, post } = setup();
    deps.storage.getObjectInfo.mockRejectedValue(new Error('R2 503 with secret-access-key-123'));

    const res = await post({ caption: 'x', mediaUrl: `${CDN}/${ALICE_KEY}` });

    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: 'Storage verification is temporarily unavailable' });
    expect(res.text).not.toContain('secret-access-key-123');
    expect(errors).toHaveBeenCalled();
    expect(await Post.countDocuments()).toBe(0);
  });

  it('refuses to attach the same upload to two posts', async () => {
    const { deps, app, post } = setup();
    const mediaUrl = await signAndStore(deps, app);

    expect((await post({ caption: 'first', mediaUrl })).status).toBe(201);
    expect((await post({ caption: 'second', mediaUrl })).status).toBe(409);
    expect(await Post.countDocuments()).toBe(1);
  });
});

describe('GET /api/v2/posts', () => {
  it('returns the newest posts first', async () => {
    const { deps, app, post } = setup();
    await post({ caption: 'older', mediaUrl: await signAndStore(deps, app) });
    await post({ caption: 'newer', mediaUrl: await signAndStore(deps, app) });

    const res = await request(app).get('/api/v2/posts');

    expect(res.status).toBe(200);
    expect(res.body.map((p: { caption: string }) => p.caption)).toEqual(['newer', 'older']);
  });
});

describe('GET /api/v2/posts?authorUid=', () => {
  it('returns only the requested author newest first', async () => {
    const { deps, app, post } = setup();
    await post({ caption: 'alice old', mediaUrl: await signAndStore(deps, app) });
    await post({ caption: 'alice new', mediaUrl: await signAndStore(deps, app) });
    await Post.create({ authorUid: 'bob-uid', username: 'Bob', caption: 'bob', mediaUrl: `${CDN}/${BOB_KEY}` });

    const res = await request(app).get('/api/v2/posts').query({ authorUid: ALICE.uid });

    expect(res.status).toBe(200);
    expect(res.body.map((p: { caption: string }) => p.caption)).toEqual(['alice new', 'alice old']);
  });

  it.each([
    ['an unknown parameter', '?sort=1'],
    ['a repeated authorUid', '?authorUid=a&authorUid=b'],
    ['an empty authorUid', '?authorUid='],
  ])('rejects %s with 400', async (_label, query) => {
    const res = await request(setup().app).get(`/api/v2/posts${query}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid feed query');
  });
});
