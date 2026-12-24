import { createApp } from './app.ts';
import { createFirebaseTokenVerifier } from './auth/tokenVerifier.ts';
import { loadConfig } from './config/env.ts';
import { ensureContentIndexes } from './content/models/index.ts';
import { connectMongo, disconnectMongo, mongoDb } from './db/mongo.ts';
import { connectPrisma } from './db/prismaClient.ts';
import { closeOnSignal } from './lifecycle/shutdown.ts';
import { startFeedStream } from './realtime/changeStream.ts';
import { createPusherPublisher } from './realtime/publisher.ts';

const config = loadConfig();

// Requests are accepted only after both databases are reachable.
const prisma = await connectPrisma(config.DATABASE_URL);
await connectMongo(config.MONGODB_URI);
await ensureContentIndexes();

const publisher = config.pusher && createPusherPublisher(config.pusher);
if (!publisher) console.warn('PUSHER_* is not set: live updates are disabled.');
const stopFeedStream = publisher ? startFeedStream(mongoDb(), publisher.publish) : async () => {};

const app = createApp({
  prisma,
  verifyToken: createFirebaseTokenVerifier(config.FIREBASE_PROJECT_ID),
  publisher,
  clientConfig: config.clientConfig,
});

const server = app.listen(config.PORT, '127.0.0.1', (error?: Error) => {
  if (error) throw error;
  console.log(`Listening on http://127.0.0.1:${config.PORT}`);
});

closeOnSignal(server, [stopFeedStream, disconnectMongo, () => prisma.$disconnect()]);
