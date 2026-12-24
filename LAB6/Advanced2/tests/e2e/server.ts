/**
 * The real application with both real databases, a real Change Stream and real Firebase Admin
 * verification against the Auth Emulator. MOCK: events are not sent to Pusher but kept in a
 * list, from which mockPusher.ts delivers them to the browser.
 */
import express from 'express';

import { createApp } from '../../src/app.ts';
import { createFirebaseTokenVerifier } from '../../src/auth/tokenVerifier.ts';
import { loadConfig } from '../../src/config/env.ts';
import { ensureContentIndexes } from '../../src/content/models/index.ts';
import { connectMongo, mongoDb } from '../../src/db/mongo.ts';
import { connectPrisma } from '../../src/db/prismaClient.ts';
import { startFeedStream } from '../../src/realtime/changeStream.ts';
import type { FeedEvent } from '../../src/realtime/eventSchema.ts';
import { createPusherPublisher } from '../../src/realtime/publisher.ts';
import { testUrls } from '../integration/databases.ts';
import setupTestDatabases from '../integration/globalSetup.ts';
import { PORT, PROJECT_ID, PUSHER } from './environment.ts';

await setupTestDatabases();
const { clientConfig } = loadConfig({
  ...process.env,
  FIREBASE_PROJECT_ID: PROJECT_ID,
  PUSHER_APP_ID: PUSHER.appId,
  PUSHER_KEY: PUSHER.key,
  PUSHER_SECRET: PUSHER.secret,
  PUSHER_CLUSTER: PUSHER.cluster,
});
const prisma = await connectPrisma(testUrls.runtime());
await connectMongo(testUrls.mongo());
await ensureContentIndexes();

const events: FeedEvent[] = [];
startFeedStream(mongoDb(), async (event) => void events.push(event));

const host = express();
host.get('/__test__/events', (req, res) => {
  res.json(events.slice(Number(req.query.from)));
});
host.post('/__test__/moderators/:userId', async (req, res) => {
  const { id: roleId } = await prisma.role.findUniqueOrThrow({ where: { name: 'moderator' } });
  await prisma.userRole.create({ data: { userId: req.params.userId, roleId } });
  res.sendStatus(204);
});
host.use(
  createApp({
    prisma,
    verifyToken: createFirebaseTokenVerifier(PROJECT_ID),
    // Signing is offline, so the real Pusher SDK does it.
    publisher: createPusherPublisher(PUSHER),
    clientConfig,
  }),
);
host.listen(PORT, '127.0.0.1');
