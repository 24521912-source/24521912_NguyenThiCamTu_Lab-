/**
 * Creates the roles and synthetic users. Safe to run again: it only adds what is missing.
 * BOOTSTRAP_ADMIN_UID optionally makes one Firebase user the first administrator, because
 * the API lets only administrators assign roles.
 */
import { connectPrisma } from '../src/db/prismaClient.ts';

const USERS: Record<string, string[]> = {
  'seed-member': ['member'],
  'seed-moderator': ['member', 'moderator'],
  'seed-admin': ['member', 'admin'],
};
const bootstrapUid = process.env.BOOTSTRAP_ADMIN_UID?.trim();
if (bootstrapUid) USERS[bootstrapUid] = ['member', 'admin'];

const prisma = await connectPrisma(process.env.MIGRATION_DATABASE_URL ?? '');

await prisma.role.createMany({
  data: ['member', 'moderator', 'admin'].map((name) => ({ name })),
  skipDuplicates: true,
});

for (const [externalId, names] of Object.entries(USERS)) {
  const user = await prisma.user.upsert({ where: { externalId }, create: { externalId }, update: {} });
  const roles = await prisma.role.findMany({ where: { name: { in: names } } });
  await prisma.userRole.createMany({
    data: roles.map((role) => ({ userId: user.id, roleId: role.id })),
    skipDuplicates: true,
  });
}

console.log(`Seeded 3 roles and ${Object.keys(USERS).length} users.`);
await prisma.$disconnect();
