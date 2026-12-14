import { afterEach, describe, expect, it, vi } from 'vitest';

import { createR2Storage, MAX_UPLOAD_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS } from '../src/storage/r2.js';
import type { R2Settings } from '../src/storage/r2.js';

// Presigning is a local HMAC computation; no request is sent to Cloudflare here.
// These tests prove what the signature covers, not that live R2 enforces it.
const settings: R2Settings = {
  endpoint: 'https://account123.r2.cloudflarestorage.com',
  accessKeyId: 'test-access-key',
  secretAccessKey: 'test-secret-key',
  bucket: 'media-bucket',
};
const storage = createR2Storage(settings);

afterEach(() => {
  vi.useRealTimers();
});

describe('createR2Storage().createUploadUrl', () => {
  it('produces a 120-second SigV4 PUT URL bound to content type and length', async () => {
    const url = new URL(
      await storage.createUploadUrl({ key: 'media/u/abc.png', mimeType: 'image/png', size: 2048 }),
    );

    expect(url.origin).toBe('https://account123.r2.cloudflarestorage.com');
    expect(url.pathname).toBe('/media-bucket/media/u/abc.png');
    expect(UPLOAD_URL_TTL_SECONDS).toBe(120);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
    expect(url.searchParams.get('X-Amz-SignedHeaders')?.split(';')).toEqual(
      expect.arrayContaining(['content-type', 'content-length', 'host']),
    );
    // The MIME type must arrive as a request header, not as a client-editable query value.
    expect(url.searchParams.has('Content-Type')).toBe(false);
  });

  it('produces a different signature when only the Content-Type changes', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-14T12:00:00Z'), toFake: ['Date'] });
    const target = { key: 'media/u/same.png', size: 2048 } as const;

    const png = new URL(await storage.createUploadUrl({ ...target, mimeType: 'image/png' }));
    const jpeg = new URL(await storage.createUploadUrl({ ...target, mimeType: 'image/jpeg' }));
    const pngAgain = new URL(await storage.createUploadUrl({ ...target, mimeType: 'image/png' }));

    expect(png.searchParams.get('X-Amz-Date')).toBe(jpeg.searchParams.get('X-Amz-Date'));
    expect(png.searchParams.get('X-Amz-Signature')).toBe(pngAgain.searchParams.get('X-Amz-Signature'));
    expect(png.searchParams.get('X-Amz-Signature')).not.toBe(jpeg.searchParams.get('X-Amz-Signature'));
  });

  it('produces a different signature when only the declared size changes', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-14T12:00:00Z'), toFake: ['Date'] });
    const target = { key: 'media/u/same.png', mimeType: 'image/png' } as const;

    const small = new URL(await storage.createUploadUrl({ ...target, size: 10 }));
    const large = new URL(await storage.createUploadUrl({ ...target, size: 11 }));

    expect(small.searchParams.get('X-Amz-Signature')).not.toBe(large.searchParams.get('X-Amz-Signature'));
  });

  it('accepts a configured expiry up to the 300-second maximum', async () => {
    const url = new URL(
      await createR2Storage({ ...settings, uploadUrlTtlSeconds: MAX_UPLOAD_URL_TTL_SECONDS }).createUploadUrl({
        key: 'k.png',
        mimeType: 'image/png',
        size: 1,
      }),
    );

    expect(MAX_UPLOAD_URL_TTL_SECONDS).toBe(300);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
  });

  it.each([0, -1, 301, 3600, 1.5, Number.NaN])('refuses an expiry of %s seconds', (uploadUrlTtlSeconds) => {
    expect(() => createR2Storage({ ...settings, uploadUrlTtlSeconds })).toThrow(RangeError);
  });

  it('does not presign a checksum of the empty request body', async () => {
    const url = await storage.createUploadUrl({ key: 'k.png', mimeType: 'image/png', size: 1 });

    expect(url).not.toMatch(/x-amz-checksum|x-amz-sdk-checksum/i);
  });

  it('never embeds the secret access key in the URL', async () => {
    const url = await storage.createUploadUrl({ key: 'k.png', mimeType: 'image/png', size: 1 });

    expect(url).not.toContain('test-secret-key');
  });
});
