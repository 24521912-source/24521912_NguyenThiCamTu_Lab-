import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createFirebaseTokenVerifier, createGuards, getUser } from '../src/auth.ts';
import type { TokenVerifier } from '../src/auth.ts';
import { errorHandler } from '../src/errors.ts';
import { verifyToken } from './helpers.ts';

function setup(verify: TokenVerifier) {
  const app = express();
  const guards = createGuards(verify, new Set(['mod-uid']));
  app.post('/user', guards.requireUser, (_req, res) => void res.json(getUser(res)));
  app.post('/moderator', ...guards.requireModerator, (_req, res) => void res.json(getUser(res)));
  app.use(errorHandler);
  return app;
}
const post = (app: express.Express, path: string, token: string) =>
  request(app).post(path).set('Authorization', `Bearer ${token}`);
const segment = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('guards', () => {
  it.each([undefined, '', 'Bearer', 'Bearer ', 'Basic abc', 'token-only', 'Bearer a b'])(
    'return 401 without calling the verifier for header %j',
    async (header) => {
      const verify = vi.fn<TokenVerifier>();
      const req = request(setup(verify)).post('/user');
      if (header !== undefined) req.set('Authorization', header);
      expect((await req).status).toBe(401);
      expect(verify).not.toHaveBeenCalled();
    },
  );

  it('return 401 without details when verification fails', async () => {
    const res = await post(setup(verifyToken), '/moderator', 'expired');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid or expired token' });
  });

  it('return 403 for a member and pass a moderator', async () => {
    const app = setup(verifyToken);
    expect((await post(app, '/moderator', 'alice-token')).status).toBe(403);
    expect((await post(app, '/moderator', 'mod-token')).body).toEqual({ uid: 'mod-uid', name: 'mod', role: 'moderator' });
    expect((await post(app, '/user', 'alice-token')).body).toEqual({ uid: 'alice-uid', name: 'alice', role: 'member' });
  });
});

describe('Firebase Admin verifier', () => {
  // The real SDK runs here; these tokens are rejected before any network request.
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: 'https://securetoken.google.com/demo', aud: 'demo', sub: 'mallory', iat: now, exp: now + 3600 };

  it.each([
    ['garbage', 'not-a-jwt'],
    ['an unsigned token', `${segment({ alg: 'none', typ: 'JWT' })}.${segment(claims)}.`],
    ['a token for another project', `${segment({ alg: 'RS256', kid: 'x' })}.${segment({ ...claims, aud: 'other' })}.c2ln`],
  ])('turns %s into a 401', async (_label, token) => {
    expect((await post(setup(createFirebaseTokenVerifier('demo')), '/user', token)).status).toBe(401);
  });
});
