import express from 'express';
import { deleteApp, getApps } from 'firebase-admin/app';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TokenExpiredError } from '../../src/server/auth/auth.types.ts';
import type { TokenVerifier } from '../../src/server/auth/auth.types.ts';
import { createFirebaseTokenVerifier } from '../../src/server/auth/firebase.ts';
import { getUser, requireAuth } from '../../src/server/auth/requireAuth.ts';
import { loadServerConfig } from '../../src/server/config/env.ts';
import { errorHandler } from '../../src/server/errors.ts';

function setup(verifyToken: TokenVerifier) {
  const app = express();
  app.use(express.json());
  app.post('/protected', requireAuth(verifyToken), (_req, res) => {
    res.json(getUser(res));
  });
  app.use(errorHandler);
  return app;
}

afterEach(async () => {
  vi.unstubAllEnvs();
  // Firebase Admin fixes emulator mode when the app is created, so each test starts without one.
  await Promise.all(getApps().map(deleteApp));
});

describe('requireAuth', () => {
  it.each([undefined, '', 'Bearer', 'Bearer ', 'Basic abc', 'token-only', 'Bearer a b'])(
    'rejects the header %j without calling the verifier',
    async (header) => {
      const verify = vi.fn<TokenVerifier>();
      const req = request(setup(verify)).post('/protected');
      if (header !== undefined) req.set('Authorization', header);
      const res = await req;

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('missing_token');
      expect(verify).not.toHaveBeenCalled();
    },
  );

  it('separates expired tokens from invalid ones and hides verifier details', async () => {
    const send = (error: Error) =>
      request(setup(async () => Promise.reject(error)))
        .post('/protected')
        .set('Authorization', 'Bearer x');

    const expired = await send(new TokenExpiredError());
    const invalid = await send(new Error('internal verifier detail'));

    expect([expired.status, expired.body.error.code]).toEqual([401, 'expired_token']);
    expect([invalid.status, invalid.body.error.code]).toEqual([401, 'invalid_token']);
    expect(invalid.text).not.toContain('internal verifier detail');
  });

  it('takes the identity from the token and ignores the body', async () => {
    const res = await request(setup(async () => ({ uid: 'alice', name: 'Alice' })))
      .post('/protected')
      .set('Authorization', 'Bearer good')
      .send({ uid: 'mallory', ownerUid: 'mallory' });

    expect(res.body).toEqual({ uid: 'alice', name: 'Alice' });
  });
});

describe('Firebase Admin verifier', () => {
  // The real SDK runs here; every token is rejected before any network request.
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

  it.each([
    ['garbage', 'not-a-jwt'],
    ['an unsigned token', unsigned(claims)],
    [
      'a token for another project',
      `${segment({ alg: 'RS256', kid: 'x' })}.${segment({ ...claims, aud: 'other' })}.c2ln`,
    ],
  ])('rejects %s', async (_label, token) => {
    const res = await request(setup(createFirebaseTokenVerifier('demo-test')))
      .post('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect([res.status, res.body.error.code]).toEqual([401, 'invalid_token']);
  });

  it('reports expiry', async () => {
    // Emulator mode skips the signature check, so expiry can be tested without a private key.
    vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', '127.0.0.1:1');

    await expect(createFirebaseTokenVerifier('demo-test')(unsigned({ ...claims, exp: now - 5 }))).rejects.toThrow(
      TokenExpiredError,
    );
  });
});

describe('server configuration', () => {
  const env = { MONGODB_URI: 'mongodb://127.0.0.1/test', FIREBASE_PROJECT_ID: 'real-project' };

  it('names invalid variables without printing values', () => {
    expect(() => loadServerConfig({ MONGODB_URI: 'secret-value' })).toThrow(/MONGODB_URI, FIREBASE_PROJECT_ID$/);
  });

  it('allows the Auth Emulator only for demo projects', () => {
    const FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';

    expect(loadServerConfig(env).PORT).toBe(4300);
    expect(() => loadServerConfig({ ...env, FIREBASE_AUTH_EMULATOR_HOST })).toThrow('FIREBASE_AUTH_EMULATOR_HOST');
    expect(
      loadServerConfig({ ...env, FIREBASE_PROJECT_ID: 'demo-local', FIREBASE_AUTH_EMULATOR_HOST }).FIREBASE_PROJECT_ID,
    ).toBe('demo-local');
  });
});
