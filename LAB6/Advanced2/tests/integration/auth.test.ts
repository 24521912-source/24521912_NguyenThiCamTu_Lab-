import { randomUUID } from 'node:crypto';

import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { authenticate } from '../../src/auth/authenticate.ts';
import { authorize } from '../../src/auth/authorize.ts';
import type { Permission, RoleName } from '../../src/auth/permissions.ts';
import { TokenExpiredError } from '../../src/auth/tokenVerifier.ts';
import type { TokenVerifier } from '../../src/auth/tokenVerifier.ts';
import { errorHandler } from '../../src/http/errors.ts';
import { useTestApp, verifyTestToken } from './testApp.ts';

const t = useTestApp();

/** One route that needs only the given permission. */
function guarded(permission: Permission, verifyToken: TokenVerifier = verifyTestToken) {
  const app = express();
  app.get('/', authenticate(verifyToken, t.prisma), authorize(permission), (_req, res) => {
    res.sendStatus(204);
  });
  app.use(errorHandler);
  return request(app).get('/');
}

const ALLOWED: Record<Permission, RoleName[]> = {
  'feed:read': ['member', 'moderator', 'admin'],
  'content:write': ['member', 'moderator', 'admin'],
  'content:moderate': ['moderator', 'admin'],
  'audit:read': ['moderator', 'admin'],
  'roles:manage': ['admin'],
};

describe.each(Object.entries(ALLOWED) as [Permission, RoleName[]][])('%s', (permission, allowed) => {
  it('answers 401 without a valid token', async () => {
    expect((await guarded(permission)).body.error.code).toBe('missing_token');
    const forged = await guarded(permission).set('Authorization', 'Bearer forged');
    expect([forged.status, forged.body.error.code]).toEqual([401, 'invalid_token']);
    expect(forged.text).not.toContain('internal verifier detail');
  });

  it.each([undefined, 'member', 'moderator', 'admin'] as const)('decides for the role %s', async (role) => {
    const user = await t.createUser(...(role ? [role] : []));
    const response = await guarded(permission).set('Authorization', `Bearer uid:${user.uid}`);
    expect(response.status).toBe(role && allowed.includes(role) ? 204 : 403);
  });
});

describe('identity', () => {
  it('separates an expired token from an invalid one', async () => {
    const response = await guarded('feed:read', async () => {
      throw new TokenExpiredError();
    }).set('Authorization', 'Bearer x');
    expect([response.status, response.body.error.code]).toEqual([401, 'expired_token']);
  });

  it('registers concurrent first requests once, as a member', async () => {
    const user = { id: '', uid: `test-${randomUUID()}` };
    const responses = await Promise.all(Array.from({ length: 8 }, () => t.send(user, 'get', '/api/me')));

    expect(new Set(responses.map((response) => response.body.id)).size).toBe(1);
    expect(responses[0]?.body).toMatchObject({ roles: ['member'], permissions: ['feed:read', 'content:write'] });
  });

  it('ignores identity and role claims in the request', async () => {
    const member = await t.createUser('member');
    const response = await t.send(member, 'get', '/api/me?roles=admin&id=x').set('X-Role', 'admin');
    expect(response.body).toMatchObject({ id: member.id, roles: ['member'] });
  });

  it('applies a revoked role to the next request and does not restore it', async () => {
    const user = await t.createUser('member');
    await t.prisma.userRole.deleteMany({ where: { userId: user.id } });
    expect((await t.send(user, 'get', '/api/me')).body).toMatchObject({ roles: [], permissions: [] });
  });
});
