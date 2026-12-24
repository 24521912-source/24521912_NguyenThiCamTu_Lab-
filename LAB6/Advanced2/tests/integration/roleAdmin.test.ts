import { randomUUID } from 'node:crypto';

import { beforeEach, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../../src/generated/prisma/client.ts';
import { changeRole } from '../../src/identity/roleService.ts';
import type { RoleChange } from '../../src/identity/roleService.ts';
import { useTestApp } from './testApp.ts';
import type { TestUser } from './testApp.ts';

const t = useTestApp();
let admin: TestUser;
let target: TestUser;

beforeEach(async () => {
  admin = await t.createUser('admin');
  target = await t.createUser('member');
});

const change = (fields: Partial<RoleChange> = {}): RoleChange => ({
  operationId: randomUUID(),
  userId: target.id,
  role: 'moderator',
  action: 'assign',
  ...fields,
});
const send = (user: TestUser, body: object) => t.send(user, 'post', '/api/admin/role-changes', body);
const rolesOf = async (user: TestUser) => (await t.send(user, 'get', '/api/me')).body.roles.sort();
const eventsFor = (targetId: string) =>
  t.prisma.moderationAuditEvent.findMany({ where: { targetId }, orderBy: { sequence: 'asc' } });

describe('POST /api/admin/role-changes', () => {
  it('assigns and revokes a role, each with an audit event', async () => {
    expect((await send(admin, change())).body).toMatchObject({ changed: true });
    expect(await rolesOf(target)).toEqual(['member', 'moderator']);
    expect((await send(admin, change({ action: 'revoke' }))).body).toMatchObject({ changed: true });
    expect(await rolesOf(target)).toEqual(['member']);

    expect(await eventsFor(target.id)).toMatchObject([
      { action: 'role.assign', actorId: admin.id, eventType: 'completed', context: { role: 'moderator' } },
      { action: 'role.revoke', actorId: admin.id, eventType: 'completed', context: { role: 'moderator' } },
    ]);
  });

  it('is closed to moderators, also for their own account', async () => {
    const moderator = await t.createUser('moderator');
    const response = await send(moderator, change({ userId: moderator.id, role: 'admin' }));
    expect(response.status).toBe(403);
    expect(await rolesOf(moderator)).toEqual(['moderator']);
  });

  it.each([
    ['an unknown field', { actorId: randomUUID() }],
    ['a list of roles', { roles: ['admin'] }],
    ['an unknown role', { role: 'owner' }],
    ['SQL instead of an ID', { userId: "' OR 1=1 --" }],
  ])('rejects %s', async (_name, fields) => {
    expect((await send(admin, { ...change(), ...fields })).status).toBe(400);
    expect(await eventsFor(target.id)).toEqual([]);
  });

  it('answers 404 for an unknown user and records nothing', async () => {
    const userId = randomUUID();
    expect((await send(admin, change({ userId }))).status).toBe(404);
    expect(await eventsFor(userId)).toEqual([]);
  });

  it('applies concurrent requests with one operation ID once', async () => {
    const body = change();
    const responses = await Promise.all(Array.from({ length: 6 }, () => send(admin, body)));
    expect(responses.map((response) => [response.status, response.body.changed])).toEqual(
      Array.from({ length: 6 }, () => [200, true]),
    );
    expect(await eventsFor(target.id)).toHaveLength(1);
  });

  it('does not repeat an old operation after a newer change', async () => {
    const assign = change();
    await send(admin, assign);
    await send(admin, change({ action: 'revoke' }));

    expect((await send(admin, { ...assign, operationId: assign.operationId.toUpperCase() })).status).toBe(200);
    expect(await rolesOf(target)).toEqual(['member']);
    expect(await eventsFor(target.id)).toHaveLength(2);
  });

  it('refuses an operation ID that was used for another change', async () => {
    const body = change();
    await send(admin, body);
    const response = await send(admin, { ...body, role: 'admin' });
    expect([response.status, response.body.error.code]).toEqual([409, 'operation_conflict']);
    expect(await rolesOf(target)).toEqual(['member', 'moderator']);
  });

  it('rolls the role change back when the audit event cannot be written', async () => {
    const brokenAudit = t.prisma.$extends({
      query: {
        moderationAuditEvent: {
          create: () => Promise.reject(new Error('audit log unavailable')),
        },
      },
    }) as unknown as PrismaClient;

    await expect(changeRole(brokenAudit, admin.id, change())).rejects.toThrow('audit log unavailable');
    expect(await rolesOf(target)).toEqual(['member']);
  });
});
