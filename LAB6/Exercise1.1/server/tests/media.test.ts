import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { MAX_UPLOAD_BYTES } from '../src/schemas/media.js';
import { ALICE, CDN, createTestDeps } from './helpers.js';

const KEY_PATTERN = /^media\/alice-uid\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

function sign(body: unknown, token: string | null = 'alice-token') {
  const deps = createTestDeps();
  const req = request(createApp(deps)).post('/api/v2/media/sign');
  if (token) req.set('Authorization', `Bearer ${token}`);
  return { deps, response: req.send(body as object) };
}

describe('POST /api/v2/media/sign', () => {
  it('returns an upload URL and matching public URL for a valid request', async () => {
    const { deps, response } = sign({ mimeType: 'image/png', size: 1024 });
    const res = await response;

    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(['publicUrl', 'uploadUrl']);

    const [target] = deps.storage.createUploadUrl.mock.calls[0] ?? [];
    expect(target).toMatchObject({ mimeType: 'image/png', size: 1024 });
    expect(target?.key).toMatch(KEY_PATTERN);
    expect(res.body.publicUrl).toBe(`${CDN}/${target?.key}`);
    expect(res.body.uploadUrl).toBe(`https://r2.test/${target?.key}?signed`);
  });

  it('generates a different random key for every request', async () => {
    const deps = createTestDeps();
    const app = createApp(deps);
    for (let i = 0; i < 2; i += 1) {
      await request(app)
        .post('/api/v2/media/sign')
        .set('Authorization', 'Bearer alice-token')
        .send({ mimeType: 'image/jpeg', size: 10 });
    }

    const [first, second] = deps.storage.createUploadUrl.mock.calls.map(([target]) => target.key);
    expect(first).not.toBe(second);
    expect(first).toMatch(/\.jpg$/);
  });

  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', async (mimeType) => {
    const res = await sign({ mimeType, size: MAX_UPLOAD_BYTES }).response;
    expect(res.status).toBe(200);
  });

  it.each([
    ['unsupported MIME type', { mimeType: 'image/gif', size: 10 }],
    ['executable disguised as data', { mimeType: 'application/x-msdownload', size: 10 }],
    ['file larger than 5 MiB', { mimeType: 'image/png', size: MAX_UPLOAD_BYTES + 1 }],
    ['zero size', { mimeType: 'image/png', size: 0 }],
    ['non-integer size', { mimeType: 'image/png', size: 1.5 }],
    ['size sent as string', { mimeType: 'image/png', size: '10' }],
    ['client-chosen object key', { mimeType: 'image/png', size: 10, key: 'media/bob/x.png' }],
    ['missing body', undefined],
  ])('rejects %s with 400', async (_label, body) => {
    const { deps, response } = sign(body);
    const res = await response;

    expect(res.status).toBe(400);
    expect(deps.storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(createApp(createTestDeps()))
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer alice-token')
      .set('Content-Type', 'application/json')
      .send('{"mimeType":');

    expect(res.status).toBe(400);
  });

  it.each([
    ['missing token', null],
    ['invalid token', 'forged-token'],
  ])('rejects a %s with 401 before validating the body', async (_label, token) => {
    const { deps, response } = sign({ mimeType: 'image/png', size: 10 }, token);
    const res = await response;

    expect(res.status).toBe(401);
    expect(deps.storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it('derives the key owner from the verified token, not the request', async () => {
    const { deps, response } = sign({ mimeType: 'image/webp', size: 10 });
    await response;

    expect(deps.storage.createUploadUrl.mock.calls[0]?.[0].key).toContain(`media/${ALICE.uid}/`);
  });
});
