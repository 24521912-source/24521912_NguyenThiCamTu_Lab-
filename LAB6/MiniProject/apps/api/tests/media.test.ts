import { createHash } from 'node:crypto';

import { MEDIA_RULES, postSchema, reelSchema, signMediaResponseSchema } from '@s3t/contracts';
import type { MediaKind } from '@s3t/contracts';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createCloudinaryMediaService } from '../src/media.ts';
import type { MediaService, StoredAsset } from '../src/media.ts';
import { DossierModel, PostModel, ReelModel } from '../src/models.ts';
import { bearer, createTestApp, savePost, useDatabase } from './helpers.ts';

const API_SECRET = 'test-api-secret';
/** What "was uploaded" to the provider. */
const assets = new Map<string, StoredAsset>();
const removed: string[] = [];
// Signing is a local computation, so the real Cloudinary SDK runs without any network access.
const media: MediaService = {
  ...createCloudinaryMediaService({ cloudName: 'demo', apiKey: '1234', apiSecret: API_SECRET }),
  findAsset: async (publicId) => assets.get(publicId) ?? null,
  removeAsset: async (publicId) => void removed.push(publicId),
};
const app = createTestApp({ media });

useDatabase();
beforeEach(() => {
  assets.clear();
  removed.length = 0;
});

const send = (path: string, body: object, user = 'alice') => request(app).post(path).set(bearer(user)).send(body);
const signBody = { image: { kind: 'image', mimeType: 'image/png', size: 10 }, video: { kind: 'video', mimeType: 'video/webm', size: 10 } };

/** Signs as `user` and pretends that the browser uploaded a file with these stored properties. */
async function upload(kind: MediaKind = 'image', change: Partial<StoredAsset> = {}, user = 'alice') {
  const signed = signMediaResponseSchema.parse((await send('/api/v2/media/sign', signBody[kind], user)).body);
  const publicId = signed.fields.public_id;
  const format = kind === 'image' ? 'png' : 'webm';
  assets.set(publicId, { url: `https://res.cloudinary.com/demo/${kind}/upload/v1/${publicId}.${format}`, format, bytes: 1024, ...change });
  return publicId;
}
const newPost = (publicId: string, change = {}) => ({
  clientRequestId: crypto.randomUUID(),
  caption: 'What I saw',
  imageAlt: 'A staircase',
  dossierId: null,
  publicId,
  ...change,
});

describe('POST /api/v2/media/sign', () => {
  it('requires a valid token, an allowed type and an allowed size', async () => {
    expect((await request(app).post('/api/v2/media/sign').send(signBody.image)).status).toBe(401);
    for (const change of [{ mimeType: 'image/gif' }, { size: MEDIA_RULES.image.maxBytes + 1 }, { kind: 'video' }, { public_id: 'mine' }]) {
      expect((await send('/api/v2/media/sign', { ...signBody.image, ...change })).status).toBe(400);
    }
  });

  it('answers 503 when no provider is configured', async () => {
    const res = await request(createTestApp()).post('/api/v2/media/sign').set(bearer('alice')).send(signBody.image);
    expect(res.status).toBe(503);
  });

  it.each(['image', 'video'] as const)('signs exactly the fields the browser sends for one %s', async (kind) => {
    const res = await send('/api/v2/media/sign', signBody[kind]);
    const { uploadUrl, fields } = signMediaResponseSchema.parse(res.body);
    const { signature } = fields;
    const signed = Object.entries(fields).filter(([name]) => name !== 'api_key' && name !== 'signature');
    const text = signed.sort(([a], [b]) => (a < b ? -1 : 1)).map((pair) => pair.join('=')).join('&');

    expect(uploadUrl).toBe(`https://api.cloudinary.com/v1_1/demo/${kind}/upload`);
    expect(signature).toBe(createHash('sha1').update(text + API_SECRET).digest('hex'));
    expect(fields.allowed_formats).toBe(MEDIA_RULES[kind].formats.join(','));
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.text).not.toContain(API_SECRET);
    expect(res.text).not.toContain('alice');
  });
});

describe('POST /api/v2/posts', () => {
  it('stores a reference and takes the author from the token', async () => {
    const publicId = await upload();
    const res = await send('/api/v2/posts', newPost(publicId));
    expect(res.status).toBe(201);
    expect(postSchema.parse(res.body)).toMatchObject({ authorUid: 'alice-uid', authorName: 'alice', isDemo: false, verification: 'unverified' });
    expect((await PostModel.findOne().lean())?.imageUrl).toContain(publicId);
  });

  it('rejects anonymous requests and fields the client may not set', async () => {
    const publicId = await upload();
    expect((await request(app).post('/api/v2/posts').send(newPost(publicId))).status).toBe(401);
    for (const change of [{ authorUid: 'bob-uid' }, { isDemo: true }, { imageUrl: 'https://evil.example/a.png' }]) {
      expect((await send('/api/v2/posts', newPost(publicId, change))).status).toBe(400);
    }
    expect(await PostModel.countDocuments()).toBe(0);
  });

  it.each([
    ['a format that is not allowed', { format: 'svg' }],
    ['a file above the limit', { bytes: MEDIA_RULES.image.maxBytes + 1 }],
    ['an empty file', { bytes: 0 }],
    ['another cloud', { url: 'https://res.cloudinary.com/other/image/upload/v1/a.png' }],
  ])('trusts the stored asset, not the declaration: %s', async (_name, change) => {
    expect((await send('/api/v2/posts', newPost(await upload('image', change)))).status).toBe(400);
  });

  it('rejects uploads of another user, of another kind and that never happened', async () => {
    const missing = await upload();
    assets.delete(missing);
    for (const publicId of [await upload('image', {}, 'bob'), await upload('video'), missing, 's3t-pulse/image/x']) {
      expect((await send('/api/v2/posts', newPost(publicId))).status).toBe(400);
    }
  });

  it('creates one post for repeated and simultaneous copies of a request', async () => {
    const body = newPost(await upload());
    const responses = await Promise.all(Array.from({ length: 8 }, () => send('/api/v2/posts', body)));
    responses.push(await send('/api/v2/posts', body));

    expect(responses.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(responses.filter(({ status }) => status === 200)).toHaveLength(8);
    expect(new Set(responses.map((res) => res.body.id)).size).toBe(1);
    expect(await PostModel.countDocuments()).toBe(1);
  });

  it('reports a reused request ID or a reused upload as a conflict', async () => {
    const body = newPost(await upload());
    await send('/api/v2/posts', body);
    expect((await send('/api/v2/posts', { ...body, caption: 'Other text' })).status).toBe(409);
    expect((await send('/api/v2/posts', newPost(body.publicId))).status).toBe(409);
  });

  it('checks the dossier and reports a provider failure as 502', async () => {
    const publicId = await upload();
    expect((await send('/api/v2/posts', newPost(publicId, { dossierId: 'unknown' }))).status).toBe(400);
    await DossierModel.create({ _id: 'handrail', title: 'Handrail', summary: 'Demo', stories: [], isDemo: true });

    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(media, 'findAsset').mockRejectedValueOnce(new Error('503 down'));
    expect((await send('/api/v2/posts', newPost(publicId, { dossierId: 'handrail' }))).status).toBe(502);
    expect((await send('/api/v2/posts', newPost(publicId, { dossierId: 'handrail' }))).body.dossierId).toBe('handrail');
  });
});

describe('POST /api/v2/reels', () => {
  it('publishes an owned video once', async () => {
    const body = { clientRequestId: crypto.randomUUID(), title: 'Clip', description: 'Hands on a keyboard', publicId: await upload('video') };
    const first = await send('/api/v2/reels', body);
    expect(first.status).toBe(201);
    expect(reelSchema.parse(first.body)).toMatchObject({ title: 'Clip', authorUid: 'alice-uid' });
    expect((await send('/api/v2/reels', body)).body).toEqual(first.body);
    expect((await send('/api/v2/reels', { ...body, clientRequestId: crypto.randomUUID(), publicId: await upload('image') })).status).toBe(400);
    expect(await ReelModel.countDocuments()).toBe(1);
  });
});

describe('DELETE /api/v2/posts/:id', () => {
  const remove = (id: string, user?: string) => request(app).delete(`/api/v2/posts/${id}`).set(user ? bearer(user) : {});

  it('lets the author or a moderator delete, and nobody else', async () => {
    const own = (await send('/api/v2/posts', newPost(await upload()))).body.id as string;
    const moderated = await savePost();
    expect((await remove(own)).status).toBe(401);
    expect((await remove(own, 'bob')).status).toBe(403);
    expect((await remove(own, 'alice')).status).toBe(204);
    expect((await remove(own, 'alice')).status).toBe(404);
    expect((await remove(moderated, 'mod')).status).toBe(204);
    expect(removed).toHaveLength(1);
  });
});
