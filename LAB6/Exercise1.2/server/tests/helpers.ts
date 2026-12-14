import { vi } from 'vitest';

import type { AppDeps } from '../src/app.js';
import type { TokenVerifier } from '../src/middleware/auth.js';
import type { MediaStorage, StoredObjectInfo } from '../src/storage/r2.js';

export const CDN = 'https://cdn.test';
export const ALICE = { uid: 'alice-uid', username: 'Alice' };
export const BOB = { uid: 'bob-uid', username: 'Bob' };

/**
 * Mock boundary: tokens are checked by a fake verifier and storage is an in-memory
 * map of "uploaded" objects; nothing here talks to Firebase or Cloudflare.
 */
export function createTestDeps() {
  const objects = new Map<string, StoredObjectInfo>();
  const verifyToken = vi.fn<TokenVerifier>(async (token) => {
    if (token === 'alice-token') return ALICE;
    if (token === 'bob-token') return BOB;
    throw new Error('invalid token');
  });
  const storage = {
    createUploadUrl: vi.fn<MediaStorage['createUploadUrl']>(async ({ key }) => `https://r2.test/${key}?signed`),
    getObjectInfo: vi.fn<MediaStorage['getObjectInfo']>(async (key) => objects.get(key) ?? null),
    putObject: vi.fn<MediaStorage['putObject']>(async ({ key, mimeType, body }) => {
      objects.set(key, { contentType: mimeType, size: body.length });
    }),
  };

  return { verifyToken, storage, cdnBaseUrl: CDN, objects } satisfies AppDeps & { objects: unknown };
}
