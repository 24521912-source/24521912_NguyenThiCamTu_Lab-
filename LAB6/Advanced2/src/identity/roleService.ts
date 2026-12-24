import { appendEvent, findEvents, isUniqueViolation } from '../audit/auditRepository.ts';
import type { Operation } from '../audit/auditRepository.ts';
import type { RoleName } from '../auth/permissions.ts';
import type { ModerationAuditEvent, PrismaClient } from '../generated/prisma/client.ts';
import { HttpError } from '../http/errors.ts';

export interface RoleChange {
  operationId: string;
  userId: string;
  role: RoleName;
  action: 'assign' | 'revoke';
}

/**
 * Changes a role and records it in one transaction. Repeating an operation ID returns the
 * recorded event and changes nothing, even if the role was changed again in the meantime.
 */
export async function changeRole(
  prisma: PrismaClient,
  actorId: string,
  { operationId, userId, role, action }: RoleChange,
): Promise<ModerationAuditEvent> {
  const operation: Operation = {
    operationId,
    actorId,
    action: `role.${action}`,
    targetId: userId,
    details: { role },
  };

  const recorded = (await findEvents(prisma, operation)).outcome;
  if (recorded) return recorded;

  try {
    return await prisma.$transaction(async (tx) => {
      if (!(await tx.user.findUnique({ where: { id: userId } }))) {
        throw new HttpError(404, 'user_not_found', 'This user does not exist.');
      }
      const { id: roleId } = await tx.role.findUniqueOrThrow({ where: { name: role } });
      const { count } =
        action === 'assign'
          ? await tx.userRole.createMany({ data: [{ userId, roleId }], skipDuplicates: true })
          : await tx.userRole.deleteMany({ where: { userId, roleId } });
      return appendEvent(tx, operation, 'completed', { changed: count > 0 });
    });
  } catch (error: unknown) {
    // A concurrent request with the same ID was faster. This transaction was rolled back.
    const { outcome } = isUniqueViolation(error) ? await findEvents(prisma, operation) : {};
    if (!outcome) throw error;
    return outcome;
  }
}
