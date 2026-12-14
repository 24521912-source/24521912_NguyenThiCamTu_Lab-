import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createFirebaseTokenVerifier } from '../src/config/firebase.js';
import { getAuthenticatedUser, requireAuth } from '../src/middleware/auth.js';
import type { TokenVerifier } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errors.js';

function appWith(verifier: TokenVerifier) {
  const app = express();
  app.get('/protected', requireAuth(verifier), (req, res) => {
    res.json(getAuthenticatedUser(req));
  });
  app.use(errorHandler);
  return app;
}

describe('requireAuth', () => {
  it('rejects requests without a bearer token', async () => {
    const verifier = vi.fn<TokenVerifier>();

    const res = await request(appWith(verifier)).get('/protected');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Missing bearer token' });
    expect(verifier).not.toHaveBeenCalled();
  });

  it('rejects malformed authorization headers', async () => {
    const verifier = vi.fn<TokenVerifier>();

    const res = await request(appWith(verifier)).get('/protected').set('Authorization', 'Basic abc');

    expect(res.status).toBe(401);
    expect(verifier).not.toHaveBeenCalled();
  });

  it('rejects tokens that fail verification', async () => {
    const verifier = vi.fn<TokenVerifier>().mockRejectedValue(new Error('expired'));

    const res = await request(appWith(verifier)).get('/protected').set('Authorization', 'Bearer bad');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Invalid or expired token' });
  });

  it('exposes the verified identity to the handler', async () => {
    const verifier = vi.fn<TokenVerifier>().mockResolvedValue({ uid: 'user-1', username: 'Alice' });

    const res = await request(appWith(verifier)).get('/protected').set('Authorization', 'Bearer good');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ uid: 'user-1', username: 'Alice' });
    expect(verifier).toHaveBeenCalledWith('good');
  });
});

describe('createFirebaseTokenVerifier', () => {
  it('rejects a token that is not a valid Firebase JWT', async () => {
    const verify = createFirebaseTokenVerifier('demo-lab6-ex12');

    await expect(verify('not-a-jwt')).rejects.toThrow();
  });
});
