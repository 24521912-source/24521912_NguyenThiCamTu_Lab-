import { z } from 'zod';

import { ContentKindSchema } from '../content/schemas.ts';
import type { PrismaClient } from '../generated/prisma/client.ts';
import { finishOperation, REASONS } from './moderationService.ts';

const AttemptSchema = z.object({
  action: z.enum(['content.hide', 'content.restore']),
  context: z.object({ kind: ContentKindSchema, reason: z.enum(REASONS) }),
});

export interface ReconcileReport {
  completed: number;
  failed: number;
  /** Still open; the next run tries them again. */
  unfinished: number;
}

/**
 * Finishes attempts that have no outcome, oldest first. It only appends events. Attempts of
 * the last minute are skipped by default, because their request may still be running.
 */
export async function reconcile(prisma: PrismaClient, minimumAgeMs = 60_000): Promise<ReconcileReport> {
  const report: ReconcileReport = { completed: 0, failed: 0, unfinished: 0 };
  const before = new Date(Date.now() - minimumAgeMs);

  // ponytail: scans the whole log. Add a partial index on attempts if the log becomes large.
  const open = await prisma.$queryRaw<{ event_id: string }[]>`
    SELECT a.event_id
      FROM moderation_audit_events a
     WHERE a.event_type = 'attempted'
       AND a.action_timestamp <= ${before}
       AND NOT EXISTS (
             SELECT 1 FROM moderation_audit_events o WHERE o.event_id = a.operation_id::text || ':outcome')`;
  const attempts = await prisma.moderationAuditEvent.findMany({
    where: { eventId: { in: open.map((row) => row.event_id) } },
    orderBy: { sequence: 'asc' },
  });

  for (const attempt of attempts) {
    try {
      const { action, context } = AttemptSchema.parse(attempt);
      const { operationId, actorId, targetId, sequence } = attempt;
      const outcome = await finishOperation(
        prisma,
        { operationId, actorId, action, targetId, details: context },
        { kind: context.kind, action: action === 'content.hide' ? 'hide' : 'restore' },
        sequence,
        { recoveredBy: 'reconciliation' },
      );
      report[outcome.eventType === 'completed' ? 'completed' : 'failed'] += 1;
    } catch (error: unknown) {
      // One operation that cannot be finished must not block the others.
      console.error(`Operation ${attempt.operationId} is still unfinished:`, error);
      report.unfinished += 1;
    }
  }
  return report;
}
