import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createUploadApp, detectImageType, type StoredImage } from '../../src/challenge-a/upload.ts';

// Harmless synthetic fixtures: a few signature bytes, never real or malicious files.
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const WEBP = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
const SPOOFED = new TextEncoder().encode('<script>alert(1)</script>');
const MAX_BYTES = 64;

const saved: StoredImage[] = [];
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const app = createUploadApp(
    {
      save: async (image) => {
        saved.push(image);
        return `img-${saved.length}`;
      },
    },
    MAX_BYTES,
  );
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  saved.length = 0;
});

function upload(bytes: Uint8Array<ArrayBuffer>, type: string, name = 'photo.png', field = 'image'): Promise<Response> {
  const form = new FormData();
  form.append(field, new Blob([bytes], { type }), name);
  return fetch(`${baseUrl}/media`, { method: 'POST', body: form });
}

describe('detectImageType', () => {
  it('recognizes PNG, JPEG and WebP signatures', () => {
    expect(detectImageType(PNG)).toBe('image/png');
    expect(detectImageType(JPEG)).toBe('image/jpeg');
    expect(detectImageType(WEBP)).toBe('image/webp');
  });

  it('rejects unknown and truncated content', () => {
    expect(detectImageType(SPOOFED)).toBeNull();
    expect(detectImageType(PNG.slice(0, 4))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});

describe('POST /media', () => {
  it('accepts and persists a valid image', async () => {
    const response = await upload(PNG, 'image/png');
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: 'img-1', type: 'image/png', size: PNG.length });
    expect(saved).toHaveLength(1);
  });

  it('rejects a spoofed image whose bytes are not an image', async () => {
    const response = await upload(SPOOFED, 'image/png', 'avatar.png');
    expect(response.status).toBe(415);
    expect(saved).toHaveLength(0);
  });

  it('rejects content that does not match the declared image type', async () => {
    const response = await upload(PNG, 'image/jpeg', 'photo.jpg');
    expect(response.status).toBe(415);
    expect(saved).toHaveLength(0);
  });

  it('rejects unexpected file types at intake', async () => {
    const response = await upload(SPOOFED, 'text/html', 'page.html');
    expect(response.status).toBe(415);
    expect(saved).toHaveLength(0);
  });

  it('rejects oversized uploads with 413', async () => {
    const oversized = new Uint8Array(MAX_BYTES + 1);
    oversized.set(PNG);
    const response = await upload(oversized, 'image/png');
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: 'LIMIT_FILE_SIZE' });
    expect(saved).toHaveLength(0);
  });

  it('rejects a request without a file', async () => {
    const response = await fetch(`${baseUrl}/media`, { method: 'POST', body: new FormData() });
    expect(response.status).toBe(400);
    expect(saved).toHaveLength(0);
  });

  it('rejects files sent under an unexpected field name', async () => {
    const response = await upload(PNG, 'image/png', 'photo.png', 'other');
    expect(response.status).toBe(400);
    expect(saved).toHaveLength(0);
  });
});
