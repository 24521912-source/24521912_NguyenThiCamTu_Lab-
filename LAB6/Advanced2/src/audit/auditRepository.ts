import type { ModerationAuditEvent, Prisma } from '../generated/prisma/client.ts';
import type { AuditEventType } from '../generated/prisma/enums.ts';
import { HttpError } from '../http/errors.ts';

/** What one operation ID stands for. A retry must repeat all of it. */
export interface Operation {
  operationId: string;
  actorId: string;
  action: string;
  targetId: string;
  /** Codes and identifiers for the audit context. Never free text or personal data. */
  details: Record<string, string>;
}

export interface OperationEvents {
  attempt: ModerationAuditEvent | undefined;
  outcome: ModerationAuditEvent | undefined;
}

/** The only write to the audit log. The runtime role has no privilege to change a row later. */
export function appendEvent(
  db: Prisma.TransactionClient,
  operation: Operation,
  eventType: AuditEventType,
  result: Prisma.InputJsonObject = {},
): Promise<ModerationAuditEvent> {
  const { operationId, actorId, action, targetId, details } = operation;
  return db.moderationAuditEvent.create({
    data: {
      eventId: `${operationId}:${eventType === 'attempted' ? 'attempt' : 'outcome'}`,
      operationId,
      eventType,
      actorId,
      action,
      targetId,
      context: { ...details, ...result },
    },
  });
}

/** Reads what is recorded for the operation. Throws 409 if its ID was used for something else. */
export async function findEvents(db: Prisma.TransactionClient, operation: Operation): Promise<OperationEvents> {
  const { operationId, actorId, action, targetId, details } = operation;
  const events = await db.moderationAuditEvent.findMany({
    where: { eventId: { in: [`${operationId}:attempt`, `${operationId}:outcome`] } },
  });

  for (const event of events) {
    const context = event.context as Record<string, unknown>;
    const same =
      event.actorId === actorId &&
      event.action === action &&
      event.targetId === targetId &&
      Object.entries(details).every(([key, value]) => context[key] === value);
    if (!same) throw new HttpError(409, 'operation_conflict', 'This operation ID was already used for something else.');
  }
  return {
    attempt: events.find((event) => event.eventType === 'attempted'),
    outcome: events.find((event) => event.eventType !== 'attempted'),
  };
}

/** A unique constraint was violated: another request has written the row first. */
export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'P2002';
}
