import { Router } from 'express';
import { z } from 'zod';

import { getUser } from '../auth/authenticate.ts';
import { authorize } from '../auth/authorize.ts';
import { ContentKindSchema } from '../content/schemas.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { HttpError, parseInput } from '../http/errors.ts';
import { moderate, REASONS } from '../moderation/moderationService.ts';
import { ContentIdSchema } from './content.ts';

const ModerationSchema = z.strictObject({
  operationId: z.uuid().toLowerCase(),
  kind: ContentKindSchema,
  targetId: ContentIdSchema,
  action: z.enum(['hide', 'restore']),
  reason: z.enum(REASONS),
});

/** The target is required, so the query always uses the (target_id, action_timestamp) index. */
const AuditQuerySchema = z.strictObject({
  targetId: z.string().min(1).max(100),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export function createModerationRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.post('/actions', authorize('content:moderate'), async (req, res) => {
    const request = parseInput(ModerationSchema, req.body);
    const { eventId, eventType, context } = await moderate(prisma, getUser(res).id, request);

    if (eventType === 'failed') {
      throw (context as { failure?: unknown }).failure === 'target_not_found'
        ? new HttpError(404, 'content_not_found', 'This content does not exist.')
        : new HttpError(409, 'superseded', 'A newer decision about this content is already in force.');
    }
    res.json({ ...request, eventId });
  });

  router.get('/audit', authorize('audit:read'), async (req, res) => {
    const { targetId, limit } = parseInput(AuditQuerySchema, req.query);
    const events = await prisma.moderationAuditEvent.findMany({
      where: { targetId },
      orderBy: [{ actionTimestamp: 'desc' }, { sequence: 'desc' }],
      take: limit,
    });
    res.json(events);
  });

  return router;
}
