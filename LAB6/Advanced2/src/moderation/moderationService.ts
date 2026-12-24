import { appendEvent, findEvents, isUniqueViolation } from '../audit/auditRepository.ts';
import type { Operation } from '../audit/auditRepository.ts';
import { applyDecision } from '../content/contentRepository.ts';
import type { ContentKind } from '../content/schemas.ts';
import type { ModerationAuditEvent, PrismaClient } from '../generated/prisma/client.ts';
import { HttpError } from '../http/errors.ts';

export const REASONS = ['spam', 'abuse', 'misinformation', 'appeal_accepted', 'other'] as const;

export interface ModerationRequest {
  operationId: string;
  kind: ContentKind;
  targetId: string;
  action: 'hide' | 'restore';
  reason: (typeof REASONS)[number];
}

/** Records the attempt, or returns what an earlier request with this ID has recorded. */
async function beginOperation(prisma: PrismaClient, operation: Operation) {
  const recorded = await findEvents(prisma, operation);
  if (recorded.attempt) return { attempt: recorded.attempt, outcome: recorded.outcome };
  try {
    return { attempt: await appendEvent(prisma, operation, 'attempted'), outcome: undefined };
  } catch (error: unknown) {
    const { attempt, outcome } = isUniqueViolation(error) ? await findEvents(prisma, operation) : {};
    if (!attempt) throw error;
    return { attempt, outcome };
  }
}

/**
 * Applies a recorded attempt to MongoDB and records the outcome. Both steps can be repeated,
 * so a retry or the reconciliation can continue after a failure at any point.
 */
export async function finishOperation(
  prisma: PrismaClient,
  operation: Operation,
  { kind, action }: Pick<ModerationRequest, 'kind' | 'action'>,
  sequence: number,
  note: { recoveredBy?: string } = {},
): Promise<ModerationAuditEvent> {
  const { operationId, targetId } = operation;
  const result = await applyDecision(kind, targetId, { operationId, sequence, hidden: action === 'hide' });
  try {
    return result === 'applied'
      ? await appendEvent(prisma, operation, 'completed', { ...note })
      : await appendEvent(prisma, operation, 'failed', { ...note, failure: result });
  } catch (error: unknown) {
    const { outcome } = isUniqueViolation(error) ? await findEvents(prisma, operation) : {};
    if (!outcome) throw error;
    return outcome;
  }
}

/**
 * PostgreSQL and MongoDB share no transaction. The attempt is recorded first, so every change
 * in MongoDB has an audit event, and an attempt without an outcome shows unfinished work.
 */
export async function moderate(
  prisma: PrismaClient,
  actorId: string,
  request: ModerationRequest,
): Promise<ModerationAuditEvent> {
  const { operationId, kind, targetId, action, reason } = request;
  const operation: Operation = {
    operationId,
    actorId,
    action: `content.${action}`,
    targetId,
    details: { kind, reason },
  };

  const { attempt, outcome } = await beginOperation(prisma, operation);
  if (outcome) return outcome;
  try {
    return await finishOperation(prisma, operation, request, attempt.sequence);
  } catch (error: unknown) {
    console.error(`Moderation operation ${operationId} is unfinished:`, error);
    throw new HttpError(
      503,
      'operation_unfinished',
      'The decision is recorded but not finished. Repeat the request with the same operation ID.',
    );
  }
}
