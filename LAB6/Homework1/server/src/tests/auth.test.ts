import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createFirebaseTokenVerifier } from '../config/firebase.js';
import { errorHandler } from '../middleware/errors.js';
import { getUser, requireAuth } from '../middleware/requireAuth.js';
import type { TokenVerifier } from '../middleware/requireAuth.js';

function setup(verifyToken: TokenVerifier) {
  const app = express();
  app.post('/protected', requireAuth(verifyToken), (_req, res) => {
    res.json(getUser(res));
  });
  app.use(errorHandler);
  return app;
}

const segment = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('requireAuth', () => {
  it.each([undefined, '', 'Bearer', 'Bearer ', 'Basic abc', 'token-only', 'Bearer a b'])(
    'returns 401 without calling the verifier for header %j',
    async (header) => {
      const verify = vi.fn<TokenVerifier>();
      const req = request(setup(verify)).post('/protected');
      if (header !== undefined) req.set('Authorization', header);

      expect((await req).status).toBe(401);
      expect(verify).not.toHaveBeenCalled();
    },
  );

  it('returns 401 without details when verification fails', async () => {
    const app = setup(async () => {
      throw new Error('internal verifier detail');
    });
    const res = await request(app).post('/protected').set('Authorization', 'Bearer expired');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid or expired token' });
  });

  it('passes the verified identity to the handler', async () => {
    const app = setup(async () => ({ uid: 'alice-uid', username: 'alice' }));
    const res = await request(app).post('/protected').set('Authorization', 'Bearer good');

    expect(res.body).toEqual({ uid: 'alice-uid', username: 'alice' });
  });
});

describe('Firebase Admin verifier', () => {
  // The real SDK runs here; these tokens are rejected before any network request.
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: 'https://securetoken.google.com/demo', aud: 'demo', sub: 'mallory', iat: now, exp: now + 3600 };

  it.each([
    ['garbage', 'not-a-jwt'],
    ['an unsigned token', `${segment({ alg: 'none', typ: 'JWT' })}.${segment(claims)}.`],
    [
      'a token for another project',
      `${segment({ alg: 'RS256', kid: 'x' })}.${segment({ ...claims, aud: 'other' })}.c2ln`,
    ],
  ])('turns %s into a 401', async (_label, token) => {
    const app = setup(createFirebaseTokenVerifier('demo'));
    expect((await request(app).post('/protected').set('Authorization', `Bearer ${token}`)).status).toBe(401);
  });
});
