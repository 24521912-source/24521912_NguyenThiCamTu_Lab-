import { readFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';

import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { MAX_CONCURRENT_AVATAR_UPLOADS } from '../src/routes/avatar.js';
import { MAX_UPLOAD_BYTES } from '../src/schemas/media.js';
import { CDN, createTestDeps } from './helpers.js';

// Genuine 16×16 images encoded by Pillow 12.1.1; storage is the in-memory mock from helpers.
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
const PNG = fixture('avatar.png');
const JPEG = fixture('avatar.jpg');
const WEBP = fixture('avatar.webp');

const ROUTE = '/api/v2/users/me/avatar';
const BOUNDARY = 'lab6-boundary';

/** Returns a still-valid PNG of exactly `total` bytes by inserting an ancillary tEXt chunk before IEND. */
function pngOfSize(total: number): Buffer {
  const iendOffset = PNG.length - 12;
  const data = Buffer.alloc(total - PNG.length - 12, 0x61);
  data.write('Comment\0', 0, 'latin1');
  const typeAndData = Buffer.concat([Buffer.from('tEXt', 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([PNG.subarray(0, iendOffset), length, typeAndData, crc, PNG.subarray(iendOffset)]);
}

function setup() {
  const deps = createTestDeps();
  const app = createApp(deps);
  const upload = (file: Buffer, contentType: string, filename = 'photo.png', field = 'avatar') =>
    request(app)
      .post(ROUTE)
      .set('Authorization', 'Bearer alice-token')
      .attach(field, file, { filename, contentType });
  const raw = (body: string | Buffer, contentType = `multipart/form-data; boundary=${BOUNDARY}`) =>
    request(app)
      .post(ROUTE)
      .set('Authorization', 'Bearer alice-token')
      .set('Content-Type', contentType)
      .send(body);
  return { deps, app, upload, raw };
}

describe('POST /api/v2/users/me/avatar', () => {
  it.each([
    ['PNG', PNG, 'image/png', 'png'],
    ['JPEG', JPEG, 'image/jpeg', 'jpg'],
    ['WebP', WEBP, 'image/webp', 'webp'],
  ])('stores a genuine %s under a generated, user-scoped key', async (_label, bytes, mimeType, ext) => {
    const { deps, upload } = setup();

    const res = await upload(bytes, mimeType, '../../etc/evil name.exe');

    expect(res.status).toBe(201);
    const [stored] = deps.storage.putObject.mock.calls[0] ?? [];
    expect(stored?.key).toMatch(new RegExp(`^avatars/alice-uid/[0-9a-f-]{36}\\.${ext}$`));
    expect(stored?.key).not.toContain('evil');
    expect(stored?.mimeType).toBe(mimeType);
    expect(stored?.body.equals(bytes)).toBe(true);
    expect(res.body).toEqual({ avatarUrl: `${CDN}/${stored?.key}`, mimeType, size: bytes.length });
  });

  it('accepts a valid image of exactly 5 MiB', async () => {
    const { deps, upload } = setup();
    const exact = pngOfSize(MAX_UPLOAD_BYTES);
    expect(exact.length).toBe(5 * 1024 * 1024);

    const res = await upload(exact, 'image/png');

    expect(res.status).toBe(201);
    expect(deps.storage.putObject).toHaveBeenCalledOnce();
  });

  it('rejects a valid image one byte over 5 MiB with 413', async () => {
    const { deps, upload } = setup();

    const res = await upload(pngOfSize(MAX_UPLOAD_BYTES + 1), 'image/png');

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: 'File too large', code: 'LIMIT_FILE_SIZE' });
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it.each([
    ['PNG bytes declared as JPEG', PNG, 'image/jpeg', /does not match/],
    ['text declared as PNG', Buffer.from('hello, not an image'), 'image/png', /not a complete/],
    ['a Windows executable named .png', Buffer.from('MZ\x90\x00\x03\x00\x00\x00 fake exe'), 'image/png', /not a complete/],
    ['an SVG declared as PNG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/png', /not a complete/],
    ['a truncated PNG', PNG.subarray(0, PNG.length - 12), 'image/png', /not a complete/],
    ['a JPEG without its end marker', JPEG.subarray(0, JPEG.length - 2), 'image/jpeg', /not a complete/],
    ['a truncated WebP', WEBP.subarray(0, WEBP.length - 4), 'image/webp', /not a complete/],
    ['a GIF declared as WebP', Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;'), 'image/webp', /not a complete/],
  ])('rejects %s with 415 without writing to storage', async (_label, bytes, mimeType, message) => {
    const { deps, upload } = setup();

    const res = await upload(bytes, mimeType);

    expect(res.status).toBe(415);
    expect(res.body.error).toMatch(message);
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it.each(['image/gif', 'text/plain', 'application/octet-stream', 'image/svg+xml'])(
    'rejects a declared %s type with 415 before buffering',
    async (mimeType) => {
      const { deps, upload } = setup();

      const res = await upload(PNG, mimeType);

      expect(res.status).toBe(415);
      expect(res.body).toEqual({ error: 'Only JPEG, PNG or WebP avatars are allowed' });
      expect(deps.storage.putObject).not.toHaveBeenCalled();
    },
  );

  it('rejects an empty file with 400', async () => {
    const { deps, upload } = setup();

    const res = await upload(Buffer.alloc(0), 'image/png');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'The avatar file is empty' });
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it('rejects a multipart body without any file with 400', async () => {
    const { deps, raw } = setup();

    const res = await raw(`--${BOUNDARY}--\r\n`);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'An "avatar" file is required' });
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it.each([
    [
      'an unexpected file field',
      (s: ReturnType<typeof setup>) => s.upload(PNG, 'image/png', 'a.png', 'photo'),
      ['LIMIT_UNEXPECTED_FILE'],
    ],
    [
      'two files',
      (s: ReturnType<typeof setup>) =>
        request(s.app)
          .post(ROUTE)
          .set('Authorization', 'Bearer alice-token')
          .attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' })
          .attach('avatar', PNG, { filename: 'b.png', contentType: 'image/png' }),
      ['LIMIT_PART_COUNT', 'LIMIT_FILE_COUNT'],
    ],
    [
      'an extra text field',
      (s: ReturnType<typeof setup>) =>
        request(s.app)
          .post(ROUTE)
          .set('Authorization', 'Bearer alice-token')
          .field('note', 'hi')
          .attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' }),
      ['LIMIT_FIELD_COUNT', 'LIMIT_PART_COUNT'],
    ],
  ])('rejects %s with a Multer 400', async (_label, send, codes) => {
    const s = setup();

    const res = await send(s);

    expect(res.status).toBe(400);
    expect(codes).toContain(res.body.code);
    expect(s.deps.storage.putObject).not.toHaveBeenCalled();
  });

  it.each([
    ['a body that ends before the closing boundary', `--${BOUNDARY}\r\nContent-Disposition: form-data; name="avatar"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n\x89PNG`],
    ['a malformed part header', `--${BOUNDARY}\r\nthis is not a header\r\n\r\nxx\r\n--${BOUNDARY}--\r\n`],
  ])('answers %s with a controlled 400', async (_label, body) => {
    const { deps, raw } = setup();

    const res = await raw(body);

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(res.text).not.toMatch(/at .+\.(js|ts)/);
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it('answers a multipart Content-Type without a boundary with a controlled 400', async () => {
    const { deps, raw } = setup();

    const res = await raw('whatever', 'multipart/form-data');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Malformed multipart body' });
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it('rejects non-multipart requests with 415', async () => {
    const { deps, raw } = setup();

    const res = await raw(JSON.stringify({ avatar: 'base64...' }), 'application/json');

    expect(res.status).toBe(415);
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', null],
    ['invalid', 'forged-token'],
  ])('authenticates before parsing: a %s token gets 401 even for a malformed body', async (_label, token) => {
    const { deps, app } = setup();
    const req = request(app).post(ROUTE).set('Content-Type', `multipart/form-data; boundary=${BOUNDARY}`);
    if (token) req.set('Authorization', `Bearer ${token}`);

    const res = await req.send('garbage that busboy would reject');

    expect(res.status).toBe(401);
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it(`answers 503 when more than ${MAX_CONCURRENT_AVATAR_UPLOADS} uploads are in flight`, async () => {
    const { deps, app } = setup();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    deps.storage.putObject.mockImplementation(() => gate);
    const send = () =>
      request(app)
        .post(ROUTE)
        .set('Authorization', 'Bearer alice-token')
        .attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' });

    const inFlight = Array.from({ length: MAX_CONCURRENT_AVATAR_UPLOADS }, () => send().then((res) => res.status));
    await expect.poll(() => deps.storage.putObject.mock.calls.length).toBe(MAX_CONCURRENT_AVATAR_UPLOADS);

    const rejected = await send();
    release();

    expect(rejected.status).toBe(503);
    expect(rejected.headers['retry-after']).toBe('1');
    expect(await Promise.all(inFlight)).toEqual(Array(MAX_CONCURRENT_AVATAR_UPLOADS).fill(201));
    // Slots are released once responses finish.
    expect((await send()).status).toBe(201);
  });

  it('upload storage failures return 500 without details', async () => {
    const { deps, upload } = setup();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    deps.storage.putObject.mockRejectedValue(new Error('R2 down: secret-key-xyz'));

    const res = await upload(PNG, 'image/png');

    expect(res.status).toBe(500);
    expect(res.text).not.toContain('secret-key-xyz');
    expect(errors).toHaveBeenCalled();
  });
});

describe('Multer scope', () => {
  it('is not applied to the presigned signing route', async () => {
    const { deps, app } = setup();

    const res = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer alice-token')
      .attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid upload request');
    expect(deps.storage.createUploadUrl).not.toHaveBeenCalled();
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });

  it('is not applied to post creation, which accepts JSON metadata only', async () => {
    const { deps, app } = setup();

    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer alice-token')
      .field('caption', 'x')
      .attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' });

    expect(res.status).toBe(400);
    expect(deps.storage.putObject).not.toHaveBeenCalled();
  });
});
