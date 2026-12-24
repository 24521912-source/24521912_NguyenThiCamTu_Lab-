import { createApp } from './app.ts';
import { createFirebaseTokenVerifier } from './auth/tokenVerifier.ts';
import { loadConfig } from './config/env.ts';
import { ensureContentIndexes } from './content/models/index.ts';
import { connectMongo, disconnectMongo } from './db/mongo.ts';
import { connectPrisma } from './db/prismaClient.ts';
import { closeOnSignal } from './lifecycle/shutdown.ts';

const config = loadConfig();

// Requests are accepted only after both databases are reachable.
const prisma = await connectPrisma(config.DATABASE_URL);
await connectMongo(config.MONGODB_URI);
await ensureContentIndexes();

const app = createApp({ prisma, verifyToken: createFirebaseTokenVerifier(config.FIREBASE_PROJECT_ID) });

const server = app.listen(config.PORT, '127.0.0.1', (error?: Error) => {
  if (error) throw error;
  console.log(`Listening on http://127.0.0.1:${config.PORT}`);
});

closeOnSignal(server, [disconnectMongo, () => prisma.$disconnect()]);
