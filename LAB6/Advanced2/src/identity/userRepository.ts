import type { PrismaClient } from '../generated/prisma/client.ts';

export interface AppUser {
  /** The stable PostgreSQL ID. MongoDB documents refer to their author by it. */
  id: string;
  roles: string[];
}

async function findUser(prisma: PrismaClient, externalId: string): Promise<AppUser | null> {
  const user = await prisma.user.findUnique({
    where: { externalId },
    select: { id: true, roles: { select: { role: { select: { name: true } } } } },
  });
  return user && { id: user.id, roles: user.roles.map(({ role }) => role.name) };
}

/**
 * Registers a verified identity on its first request and makes it a member. Later requests
 * never add roles, so a revoked member role stays revoked.
 */
export async function findOrCreateUser(prisma: PrismaClient, externalId: string): Promise<AppUser> {
  const known = await findUser(prisma, externalId);
  if (known) return known;

  await prisma.$transaction(async (tx) => {
    // Of several first requests at once, the unique external ID lets only one insert the user.
    const { count } = await tx.user.createMany({ data: [{ externalId }], skipDuplicates: true });
    if (count === 0) return;
    await tx.userRole.create({
      data: { user: { connect: { externalId } }, role: { connect: { name: 'member' } } },
    });
  });

  const created = await findUser(prisma, externalId);
  if (!created) throw new Error('The user is missing after registration');
  return created;
}
