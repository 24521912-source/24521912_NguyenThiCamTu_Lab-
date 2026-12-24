import { createHash } from 'node:crypto';

import { MAX_UPLOAD_BYTES, SignMediaResponseSchema } from '@lab6-hw1/contracts';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createCloudinaryMediaService, isOwnedPublicId } from '../services/media.js';
import { createTestApp } from './helpers.js';

const API_SECRET = 'test-api-secret';
// Signing is a local computation, so the real Cloudinary SDK runs without any network access.
const media = createCloudinaryMediaService({ cloudName: 'demo', apiKey: '1234', apiSecret: API_SECRET });
const app = createTestApp({ media });

const sign = (body: unknown, token = 'alice-token') =>
  request(app)
    .post('/api/v2/media/sign')
    .set('Authorization', `Bearer ${token}`)
    .send(body as object);

describe('POST /api/v2/media/sign', () => {
  it('returns 401 without a token and with an invalid token', async () => {
    const body = { mimeType: 'image/png', size: 10 };
    expect((await request(app).post('/api/v2/media/sign').send(body)).status).toBe(401);
    expect((await sign(body, 'forged')).status).toBe(401);
  });

  it.each([
    [{ mimeType: 'image/gif', size: 10 }],
    [{ mimeType: 'image/png', size: 0 }],
    [{ mimeType: 'image/png', size: MAX_UPLOAD_BYTES + 1 }],
    [{ mimeType: 'image/png' }],
    [{ mimeType: 'image/png', size: 10, public_id: 'chosen-by-client' }],
    [{}],
  ])('returns 400 for %j', async (body) => {
    const res = await sign(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request body');
  });

  it('returns parameters whose signature covers every constraint', async () => {
    const res = await sign({ mimeType: 'image/png', size: MAX_UPLOAD_BYTES });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');

    const { uploadUrl, fields } = SignMediaResponseSchema.parse(res.body);
    expect(uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
    expect(fields.allowed_formats).toBe('jpg,png,webp');
    expect(Math.abs(Number(fields.timestamp) - Date.now() / 1000)).toBeLessThan(10);

    // Independent implementation of the documented algorithm: sorted parameters + secret, SHA-1.
    const toSign = `allowed_formats=${fields.allowed_formats}&overwrite=false&public_id=${fields.public_id}&timestamp=${fields.timestamp}`;
    expect(fields.signature).toBe(createHash('sha1').update(toSign + API_SECRET).digest('hex'));
  });

  it('never returns the API secret', async () => {
    expect((await sign({ mimeType: 'image/png', size: 10 })).text).not.toContain(API_SECRET);
  });

  it('creates a new asset ID per request, bound to the authenticated user', async () => {
    const body = { mimeType: 'image/webp', size: 10 };
    const [first, second, bob] = [await sign(body), await sign(body), await sign(body, 'bob-token')].map(
      (res) => SignMediaResponseSchema.parse(res.body).fields.public_id,
    );

    expect(first).not.toBe(second);
    expect(isOwnedPublicId(first ?? '', 'alice-uid')).toBe(true);
    expect(isOwnedPublicId(first ?? '', 'bob-uid')).toBe(false);
    expect(isOwnedPublicId(bob ?? '', 'bob-uid')).toBe(true);
    expect(isOwnedPublicId(`${first}/../x`, 'alice-uid')).toBe(false);
  });

  it('returns 503 when storage is not configured, but still authenticates first', async () => {
    const bare = request(createTestApp());
    const body = { mimeType: 'image/png', size: 10 };
    expect((await bare.post('/api/v2/media/sign').send(body)).status).toBe(401);
    expect(
      (await bare.post('/api/v2/media/sign').set('Authorization', 'Bearer alice-token').send(body)).status,
    ).toBe(503);
  });
});
