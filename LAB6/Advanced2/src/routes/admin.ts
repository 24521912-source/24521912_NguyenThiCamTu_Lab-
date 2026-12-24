import { Router } from 'express';
import { z } from 'zod';

import { getUser } from '../auth/authenticate.ts';
import { authorize } from '../auth/authorize.ts';
import { ROLE_NAMES } from '../auth/permissions.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { parseInput } from '../http/errors.ts';
import { changeRole } from '../identity/roleService.ts';

const RoleChangeSchema = z.strictObject({
  operationId: z.uuid().toLowerCase(),
  userId: z.uuid().toLowerCase(),
  role: z.enum(ROLE_NAMES),
  action: z.enum(['assign', 'revoke']),
});

export function createAdminRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.post('/role-changes', authorize('roles:manage'), async (req, res) => {
    const change = parseInput(RoleChangeSchema, req.body);
    const { eventId, context } = await changeRole(prisma, getUser(res).id, change);
    res.json({ ...change, eventId, changed: (context as { changed?: unknown }).changed === true });
  });

  return router;
}
