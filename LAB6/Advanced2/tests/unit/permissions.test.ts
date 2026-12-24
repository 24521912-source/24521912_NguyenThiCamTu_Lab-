import { describe, expect, it } from 'vitest';

import { permissionsOf } from '../../src/auth/permissions.ts';

describe('permissionsOf', () => {
  it.each([
    [[], []],
    [['member'], ['feed:read', 'content:write']],
    [['moderator'], ['feed:read', 'content:write', 'content:moderate', 'audit:read']],
    [['admin'], ['feed:read', 'content:write', 'content:moderate', 'audit:read', 'roles:manage']],
  ])('gives the roles %j the permissions %j', (roles, expected) => {
    expect(permissionsOf(roles)).toEqual(expected);
  });

  it('combines roles without repeating and ignores names it does not know', () => {
    expect(permissionsOf(['moderator', 'member', 'owner', '__proto__'])).toEqual(permissionsOf(['moderator']));
  });
});
