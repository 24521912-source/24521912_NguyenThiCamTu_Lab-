import { once } from 'node:events';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { request, type ClientRequest, type IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.ts';
import { MAX_CONCURRENT_UPLOADS, MAX_FILE_BYTES } from '../server/media/upload.ts';
import { bearer, serve, testConfig } from './helpers.ts';

const blank = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: '#336699' } });

let png: Buffer;
let jpeg: Buffer;
let mediaDir: string;
let base: string;

beforeAll(async () => {
  png = await blank(64, 64).png().toBuffer();
  jpeg = await blank(64, 64).jpeg().toBuffer();
});

beforeEach(async () => {
  mediaDir = await mkdtemp(path.join(tmpdir(), 'advanced4-'));
  base = await serve(createApp(testConfig({ mediaDir })));
});

afterEach(() => rm(mediaDir, { recursive: true, force: true }));

const stored = () => readdir(mediaDir);

function form(bytes: Uint8Array, type: string, name = 'photo', field = 'file') {
  const data = new FormData();
  data.append(field, new Blob([Uint8Array.from(bytes)], { type }), name);
  return data;
}

const upload = (body: BodyInit, headers: Record<string, string> = bearer('alice')) =>
  fetch(`${base}/api/media`, { method: 'POST', headers, body });

/** Starts an upload whose body never ends. */
function openUpload(headers: Record<string, string>): ClientRequest {
  const req = request(`${base}/api/media`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'multipart/form-data; boundary=x' },
  });
  req.on('error', () => {});
  req.write('--x\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n');
  return req;
}

const statusOf = async (req: ClientRequest) => ((await once(req, 'response')) as [IncomingMessage])[0].statusCode;

describe('accepted uploads', () => {
  it.each([
    ['PNG', () => png, 'image/png'],
    ['JPEG', () => jpeg, 'image/jpeg'],
  ])('stores a valid %s as private media under a server-made name', async (_name, bytes, type) => {
    const response = await upload(form(bytes(), type, '../../evil.html'));
    expect(response.status).toBe(201);
    const body = (await response.json()) as { id: string };
    expect(body).toEqual({ id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string, type, size: bytes().length, published: false });
    expect((await stored()).sort()).toEqual([`${body.id}.bin`, `${body.id}.json`]);
    expect(await readFile(path.join(mediaDir, `${body.id}.bin`))).toEqual(bytes());
    expect(JSON.parse(await readFile(path.join(mediaDir, `${body.id}.json`), 'utf8'))).toMatchObject({ owner: 'alice', type });
  });
});

describe('rejected uploads leave storage empty', () => {
  const text = Buffer.from('This is a harmless text file.');
  const empty = Buffer.alloc(0);
  const twoFiles = () => {
    const data = form(png, 'image/png');
    data.append('file', new Blob([Uint8Array.from(png)], { type: 'image/png' }), 'second');
    return data;
  };
  const extraField = () => {
    const data = form(png, 'image/png');
    data.append('owner', 'bob');
    return data;
  };

  it.each<[string, number, () => BodyInit]>([
    ['no file', 400, () => new FormData()],
    ['empty file', 400, () => form(empty, 'image/png')],
    ['wrong field name', 400, () => form(png, 'image/png', 'photo', 'avatar')],
    ['two files', 400, twoFiles],
    ['extra text field', 400, extraField],
    ['a body that is not multipart', 400, () => 'plain text'],
    ['a file over 2 MiB', 413, () => form(Buffer.concat([png, Buffer.alloc(MAX_FILE_BYTES)]), 'image/png')],
    ['text renamed to .png', 415, () => form(text, 'image/png', 'photo.png')],
    ['PNG declared as JPEG', 415, () => form(png, 'image/jpeg', 'photo.jpg')],
    ['JPEG declared as PNG', 415, () => form(jpeg, 'image/png')],
    ['PNG declared as HTML', 415, () => form(png, 'text/html')],
    ['truncated signature', 415, () => form(png.subarray(0, 7), 'image/png')],
    ['signature without an image', 422, () => form(png.subarray(0, 8), 'image/png')],
    ['signature followed by text', 422, () => form(Buffer.concat([jpeg.subarray(0, 3), text]), 'image/jpeg')],
    ['image cut in half', 422, () => form(png.subarray(0, png.length / 2), 'image/png')],
  ])('%s: %i', async (_name, status, body) => {
    const response = await upload(body());
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: expect.any(String) as string });
    expect(await stored()).toEqual([]);
  });

  it('a small file with too many pixels: 422', async () => {
    const bomb = await blank(5000, 4000).png().toBuffer();
    expect(bomb.length).toBeLessThan(MAX_FILE_BYTES);
    expect((await upload(form(bomb, 'image/png'))).status).toBe(422);
    expect(await stored()).toEqual([]);
  });

  it('malformed multipart: 400', async () => {
    const headers = { ...bearer('alice'), 'Content-Type': 'multipart/form-data; boundary=x' };
    expect((await upload('--x\r\nbroken', headers)).status).toBe(400);
    expect((await upload('data', { ...headers, 'Content-Type': 'multipart/form-data' })).status).toBe(400);
    expect(await stored()).toEqual([]);
  });

  it('anonymous: 401, viewer: 403', async () => {
    expect((await upload(form(png, 'image/png'), {})).status).toBe(401);
    expect((await upload(form(png, 'image/png'), bearer('carol'))).status).toBe(403);
    expect(await stored()).toEqual([]);
  });
});

describe('resource limits', () => {
  it.each([
    [401, {}],
    [403, bearer('carol')],
  ])('answers %i before the body has arrived', async (status, headers) => {
    const req = openUpload(headers);
    expect(await statusOf(req)).toBe(status);
    req.destroy();
  });

  it('answers 503 at the concurrency cap and frees the slots of disconnected clients', async () => {
    const open = Array.from({ length: MAX_CONCURRENT_UPLOADS }, () => openUpload(bearer('alice')));
    await vi.waitFor(async () => {
      const response = await upload(form(png, 'image/png'), bearer('bob'));
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('5');
    });
    const before = (await stored()).length;
    for (const req of open) req.destroy();
    await vi.waitFor(async () => expect((await upload(form(png, 'image/png'), bearer('bob'))).status).toBe(201));
    expect(await stored()).toHaveLength(before + 2);
  });
});
