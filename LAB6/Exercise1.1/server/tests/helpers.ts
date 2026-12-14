import { vi } from 'vitest';

import type { AppDeps } from '../src/app.js';
import type { TokenVerifier } from '../src/middleware/auth.js';
import type { MediaStorage } from '../src/storage/r2.js';

export const CDN = 'https://cdn.test';
export const ALICE = { uid: 'alice-uid', username: 'Alice' };

/** Mock boundary: tokens are checked by a fake verifier, storage never touches the network. */
export function createTestDeps() {
  const verifyToken = vi.fn<TokenVerifier>(async (token) => {
    if (token === 'alice-token') return ALICE;
    throw new Error('invalid token');
  });
  const storage = {
    createUploadUrl: vi.fn<MediaStorage['createUploadUrl']>(async ({ key }) => `https://r2.test/${key}?signed`),
  };

  return { verifyToken, storage, cdnBaseUrl: CDN } satisfies AppDeps;
}
