import { deleteApp, getApps } from 'firebase-admin/app';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFirebaseTokenVerifier, TokenExpiredError } from '../../src/auth/tokenVerifier.ts';

// The real SDK runs here; it rejects every one of these tokens before any network request.
const now = Math.floor(Date.now() / 1000);
const claims = {
  iss: 'https://securetoken.google.com/demo-test',
  aud: 'demo-test',
  sub: 'mallory',
  iat: now - 10,
  exp: now + 3600,
};
const segment = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const unsigned = (payload: object) => `${segment({ alg: 'none', typ: 'JWT' })}.${segment(payload)}.`;

afterEach(async () => {
  vi.unstubAllEnvs();
  // Firebase Admin fixes emulator mode when the app is created, so each test starts without one.
  await Promise.all(getApps().map(deleteApp));
});

describe('Firebase verifier', () => {
  it('rejects text that is no token and a well-formed token without a signature', async () => {
    const verify = createFirebaseTokenVerifier('demo-test');
    await expect(verify('not-a-token')).rejects.toThrow();
    await expect(verify(unsigned(claims))).rejects.toThrow();
  });

  it('reports expiry as its own error', async () => {
    vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', '127.0.0.1:1');
    const verify = createFirebaseTokenVerifier('demo-test');
    await expect(verify(unsigned({ ...claims, iat: now - 7200, exp: now - 3600 }))).rejects.toThrow(TokenExpiredError);
  });
});
