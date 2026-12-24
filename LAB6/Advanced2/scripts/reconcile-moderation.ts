/** Finishes moderation operations that were interrupted between the two databases. */
import { loadConfig } from '../src/config/env.ts';
import { connectMongo, disconnectMongo } from '../src/db/mongo.ts';
import { connectPrisma } from '../src/db/prismaClient.ts';
import { reconcile } from '../src/moderation/reconcile.ts';

const config = loadConfig();
const prisma = await connectPrisma(config.DATABASE_URL);
try {
  await connectMongo(config.MONGODB_URI);
  const report = await reconcile(prisma);
  console.log(`Completed: ${report.completed}, failed: ${report.failed}, still unfinished: ${report.unfinished}`);
  if (report.unfinished > 0) process.exitCode = 1;
} finally {
  await disconnectMongo();
  await prisma.$disconnect();
}
