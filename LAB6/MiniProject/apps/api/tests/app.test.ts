import { demoRecords, healthSchema, postSchema, snapshotSchema } from '@s3t/contracts';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { loadServerConfig } from '../src/env.ts';
import { DossierModel, MatchModel, PostModel, ReelModel, StreakModel } from '../src/models.ts';
import { bearer, CLIENT_ORIGIN, createTestApp, savePost, useDatabase } from './helpers.ts';

useDatabase();

describe('application', () => {
  it('reports health and allows only the configured browser origin', async () => {
    const res = await request(createTestApp()).get('/api/health').set('Origin', 'https://evil.example');
    expect(healthSchema.parse(res.body)).toEqual({ status: 'ok' });
    expect(res.headers['access-control-allow-origin']).toBe(CLIENT_ORIGIN);
  });

  it('answers malformed, oversized and unknown requests with safe JSON errors', async () => {
    const app = createTestApp();
    const send = (body: string) => request(app).patch('/api/v2/posts/x').set({ ...bearer('mod'), 'Content-Type': 'application/json' }).send(body);
    expect(await send('{"broken')).toMatchObject({ status: 400, body: { error: 'Invalid request body' } });
    expect((await send(JSON.stringify({ text: 'x'.repeat(20_000) }))).status).toBe(413);
    expect(await request(app).get('/api/nope')).toMatchObject({ status: 404, body: { error: 'Not found' } });
  });

  it('serves the web app on page addresses, but not for missing files or API routes', async () => {
    const app = createTestApp({ webRoot: path.join(import.meta.dirname, 'fixtures/web') });
    for (const page of ['/', '/dossier/library-staircase']) {
      const res = await request(app).get(page);
      expect(res).toMatchObject({ status: 200, text: expect.stringContaining('built index') });
      expect(res.headers).toMatchObject({ 'cache-control': 'no-cache', 'content-security-policy': expect.stringContaining("frame-ancestors 'none'") });
    }
    expect((await request(app).get('/assets/app-1.js')).headers['cache-control']).toContain('immutable');
    for (const missing of ['/assets/none.js', '/media/none.svg', '/api/nope', '/..%2f..%2fapp.test.ts']) {
      expect((await request(app).get(missing)).status).toBe(404);
    }
  });

  it('hides internal error details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(PostModel, 'find').mockImplementation(() => {
      throw new Error('secret connection string');
    });
    const res = await request(createTestApp()).get('/api/v2/snapshot');
    expect(res).toMatchObject({ status: 500, body: { error: 'Internal server error' } });
  });

  it('names a missing variable without printing values', () => {
    expect(() => loadServerConfig({ MONGODB_URI: 'mysql://user:hunter2@host', CLIENT_ORIGIN: CLIENT_ORIGIN })).toThrow(
      'Invalid or missing server environment variables: FIREBASE_PROJECT_ID, MONGODB_URI',
    );
  });
});

describe('persistence', () => {
  it.each([PostModel, ReelModel, StreakModel])('indexes createdAt descending and clientRequestId on $modelName', async (model) => {
    const indexes = await model.collection.indexes();
    expect(indexes.some(({ key }) => JSON.stringify(key) === '{"createdAt":-1}')).toBe(true);
    expect(indexes.some(({ key, unique }) => 'clientRequestId' in key && unique)).toBe(true);
  });

  it('returns an empty snapshot and then the stored records', async () => {
    const app = createTestApp();
    expect(snapshotSchema.parse((await request(app).get('/api/v2/snapshot')).body)).toMatchObject({ posts: [], petition: null });

    await savePost();
    const { id, ...match } = demoRecords.matches[0]!;
    await MatchModel.create({ _id: id, ...match });
    const res = await request(app).get('/api/v2/snapshot');
    expect(snapshotSchema.parse(res.body)).toMatchObject({ posts: [{ caption: 'A stored post', version: 1 }], matches: [demoRecords.matches[0]] });
    expect(res.text).not.toContain('clientRequestId');
  });

  it('returns a dossier with its own posts, or 404', async () => {
    await DossierModel.create({ _id: 'handrail', title: 'Loose handrail', summary: 'Demo', stories: [], isDemo: true });
    await savePost({ dossierId: 'handrail', caption: 'In the dossier' });
    await savePost();
    const app = createTestApp();
    expect((await request(app).get('/api/v2/dossiers/handrail')).body).toMatchObject({
      dossier: { id: 'handrail' },
      posts: [{ caption: 'In the dossier' }],
    });
    expect((await request(app).get('/api/v2/dossiers/unknown')).status).toBe(404);
  });
});

describe('PATCH /api/v2/posts/:id', () => {
  const verify = (id: string, user?: string) =>
    request(createTestApp()).patch(`/api/v2/posts/${id}`).set(user ? bearer(user) : {}).send({ verification: 'verified' });

  it('lets only a moderator verify a post', async () => {
    const id = await savePost();
    expect((await verify(id)).status).toBe(401);
    expect((await verify(id, 'alice')).status).toBe(403);
    expect(await PostModel.findById(id).lean()).toMatchObject({ verification: 'unverified', version: 1 });

    expect(postSchema.parse((await verify(id, 'mod')).body)).toMatchObject({ id, verification: 'verified', version: 2 });
  });

  it('answers 404 for an unknown or malformed ID', async () => {
    expect((await verify('64b000000000000000000000', 'mod')).status).toBe(404);
    expect((await verify('not-an-id', 'mod')).status).toBe(404);
  });
});
