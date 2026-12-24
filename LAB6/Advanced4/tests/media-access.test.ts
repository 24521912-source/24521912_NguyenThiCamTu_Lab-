import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { request, type IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import { MediaStore } from '../server/media/store.ts';
import { bearer, serve, testConfig } from './helpers.ts';

let root: string;
let mediaDir: string;
let base: string;
let png: Buffer;
let id: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'advanced4-'));
  mediaDir = path.join(root, 'media');
  base = await serve(createApp(testConfig({ mediaDir })));
  png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#336699' } }).png().toBuffer();
  const data = new FormData();
  data.append('file', new Blob([Uint8Array.from(png)], { type: 'image/png' }), 'page.html');
  const response = await fetch(`${base}/api/media`, { method: 'POST', headers: bearer('alice'), body: data });
  ({ id } = (await response.json()) as { id: string });
});

afterEach(() => rm(root, { recursive: true, force: true }));

type Name = Parameters<typeof bearer>[0];
const read = (user: Name, mediaId = id) => fetch(`${base}/api/media/${mediaId}`, { headers: bearer(user) });
const publish = (user: Name, mediaId = id) =>
  fetch(`${base}/api/media/${mediaId}/publish`, { method: 'POST', headers: bearer(user) });

describe('private media', () => {
  it('is readable by its owner with the content type stored on the server', async () => {
    const response = await read('alice');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(Buffer.from(await response.arrayBuffer())).toEqual(png);
  });

  it('looks the same as missing media to other users', async () => {
    const [foreign, missing] = await Promise.all([read('bob'), read('bob', crypto.randomUUID())]);
    expect([foreign.status, missing.status]).toEqual([404, 404]);
    expect(await foreign.text()).toBe(await missing.text());
    expect((await read('carol')).status).toBe(404);
  });

  it('needs authentication', async () => {
    expect((await fetch(`${base}/api/media/${id}`)).status).toBe(401);
    expect((await fetch(`${base}/api/media/${id}/publish`, { method: 'POST' })).status).toBe(401);
  });
});

describe('publication', () => {
  it('is refused to everyone except the owner', async () => {
    expect((await publish('bob')).status).toBe(404);
    expect((await publish('carol')).status).toBe(403);
    expect((await read('bob')).status).toBe(404);
  });

  it('makes media readable by other signed-in users and can be repeated', async () => {
    const response = await publish('alice');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id, type: 'image/png', size: png.length, published: true });
    expect((await publish('alice')).status).toBe(200);
    expect((await read('bob')).status).toBe(200);
    expect((await read('carol')).status).toBe(200);
    expect((await fetch(`${base}/api/media/${id}`)).status).toBe(401);
    expect((await readdir(mediaDir)).sort()).toEqual([`${id}.bin`, `${id}.json`]);
  });
});

describe('unsafe references', () => {
  const secret = { id: 'secret', owner: 'alice', type: 'image/png', size: 1, published: true };

  // http.request sends the path unchanged, while fetch would normalise "..".
  it.each(['..%2Fsecret', '..%5Csecret', '../secret', '%2e%2e%2fsecret', '..%2Fsecret%00', 'secret', 'C:%5Csecret'])(
    'rejects %s',
    async (reference) => {
      await writeFile(path.join(root, 'secret.json'), JSON.stringify(secret));
      await writeFile(path.join(root, 'secret.bin'), 'secret');
      const req = request(`${base}/`, { path: `/api/media/${reference}`, headers: bearer('alice') });
      req.end();
      const [response] = (await once(req, 'response')) as [IncomingMessage];
      expect(response.statusCode).toBe(404);
      response.resume();
    },
  );

  it('never reach the file system, even without the route', async () => {
    const store = new MediaStore(mediaDir);
    expect(await store.find('../secret')).toBeNull();
    expect(() => store.read({ ...secret, id: '../secret', type: 'image/png' })).toThrow();
  });
});
