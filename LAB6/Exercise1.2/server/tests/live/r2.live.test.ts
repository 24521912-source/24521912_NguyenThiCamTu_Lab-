import { existsSync, readFileSync } from 'node:fs';

import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { afterAll, describe, expect, it } from 'vitest';

import { loadServerConfig } from '../../src/config/env.js';
import { buildObjectKey } from '../../src/storage/mediaKeys.js';
import { createR2Storage } from '../../src/storage/r2.js';

/**
 * LIVE check against the configured Cloudflare R2 bucket. Skipped unless LIVE_R2=1, because it
 * writes (and then deletes) one harmless 16×16 PNG. Run only against an approved demo bucket:
 *   $env:LIVE_R2='1'; npx vitest run tests/live; Remove-Item Env:LIVE_R2
 */
const enabled = process.env.LIVE_R2 === '1';
if (enabled && existsSync('.env')) process.loadEnvFile('.env');

const PNG = readFileSync(new URL('../fixtures/avatar.png', import.meta.url));

describe.skipIf(!enabled)('live S3-compatible presigned PUT enforcement (R2 or local RustFS)', () => {
  const config = enabled ? loadServerConfig() : undefined;
  const settings = {
    endpoint: config?.STORAGE_ENDPOINT ?? '',
    accessKeyId: config?.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: config?.R2_SECRET_ACCESS_KEY ?? '',
    bucket: config?.R2_BUCKET ?? '',
  };
  const storage = createR2Storage(settings);
  const written: string[] = [];

  afterAll(async () => {
    const client = new S3Client({
      region: 'auto',
      endpoint: settings.endpoint,
      forcePathStyle: true,
      credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey },
    });
    await Promise.all(written.map((Key) => client.send(new DeleteObjectCommand({ Bucket: settings.bucket, Key }))));
  });

  async function signedPut(contentType: string, body: Buffer) {
    const key = buildObjectKey('live-smoke-test', 'image/png');
    written.push(key);
    const url = await storage.createUploadUrl({ key, mimeType: 'image/png', size: PNG.length });
    const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': contentType }, body });
    return { key, status: res.status };
  }

  it('accepts a PUT whose Content-Type and length match the signature', async () => {
    const { key, status } = await signedPut('image/png', PNG);

    expect(status).toBe(200);
    expect(await storage.getObjectInfo(key)).toEqual({ contentType: 'image/png', size: PNG.length });
  });

  it('rejects a PUT with a different Content-Type', async () => {
    const { key, status } = await signedPut('text/html', PNG);

    expect(status).toBe(403);
    expect(await storage.getObjectInfo(key)).toBeNull();
  });

  it('rejects a PUT whose body length differs from the signed size', async () => {
    const { key, status } = await signedPut('image/png', Buffer.concat([PNG, Buffer.from([0])]));

    expect(status).toBe(403);
    expect(await storage.getObjectInfo(key)).toBeNull();
  });
});
