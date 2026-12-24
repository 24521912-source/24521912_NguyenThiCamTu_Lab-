import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { v2 as cloudinary } from 'cloudinary';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { createCloudinaryMediaService } from '../services/media.js';

// The SDK picks http or https when it is imported, so the local endpoint is announced first.
vi.hoisted(() => {
  process.env.CLOUDINARY_URL = 'cloudinary://key:api-secret@demo?upload_prefix=http://127.0.0.1';
});

/** Local stand-in for the Cloudinary Admin API; the real SDK sends the requests. */
const server = createServer((req, res) => {
  const reply = (status: number, body: object) => {
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  };
  const path = decodeURIComponent(req.url?.split('?')[0] ?? '');
  if (path === '/v1_1/demo/resources/image/upload/evidence-feed/a/ok') {
    reply(200, { secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/x.png', format: 'png', bytes: 9 });
  } else if (path.endsWith('/missing')) {
    reply(404, { error: { message: 'Resource not found' } });
  } else {
    reply(401, { error: { message: 'Invalid credentials' } });
  }
});

beforeAll(() => new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve)));
afterAll(() => new Promise((resolve) => server.close(resolve)));

it('maps Admin API responses and never exposes the API secret in errors', async () => {
  const media = createCloudinaryMediaService({ cloudName: 'demo', apiKey: 'key', apiSecret: 'api-secret' });
  cloudinary.config({ upload_prefix: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });

  await expect(media.findAsset('evidence-feed/a/ok')).resolves.toEqual({
    url: 'https://res.cloudinary.com/demo/image/upload/v1/x.png',
    format: 'png',
    bytes: 9,
  });
  await expect(media.findAsset('evidence-feed/a/missing')).resolves.toBeNull();

  const error: unknown = await media.findAsset('evidence-feed/a/denied').catch((reason: unknown) => reason);
  expect(error).toBeInstanceOf(Error);
  expect(String(error)).toContain('401');
  expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain('api-secret');
});
