import { describe, expect, it } from 'vitest';

import { createR2Storage, UPLOAD_URL_TTL_SECONDS } from '../src/storage/r2.js';

// Presigning is a local HMAC computation; no request is sent to Cloudflare here.
const storage = createR2Storage({
  endpoint: 'https://account123.r2.cloudflarestorage.com',
  accessKeyId: 'test-access-key',
  secretAccessKey: 'test-secret-key',
  bucket: 'media-bucket',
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
