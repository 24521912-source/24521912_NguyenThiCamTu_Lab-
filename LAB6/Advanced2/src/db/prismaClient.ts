import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client.ts';

/** Creates the one client of a process. Rejects if PostgreSQL does not answer. */
export async function connectPrisma(connectionString: string): Promise<PrismaClient> {
  const prisma = new PrismaClient({
    adapter: new PrismaPg(
      { connectionString, connectionTimeoutMillis: 10_000 },
      { onPoolError: (error) => console.error('PostgreSQL error:', error.message) },
    ),
  });
  // The pool connects lazily, so a query is needed to prove the connection.
  await prisma.$queryRaw`SELECT 1`;
  return prisma;
}
