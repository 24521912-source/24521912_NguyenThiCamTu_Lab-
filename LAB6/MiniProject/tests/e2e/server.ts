/**
 * The real API, Change Stream and production build on a temporary MongoDB replica set. Only the
 * external services are replaced: token verification, the storage lookup and Pusher.
 */
import path from 'node:path';

import { demoRecords, demoUpdates } from '@s3t/contracts';
import type { Delta } from '@s3t/contracts';
import express from 'express';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

import { seedDemoContent } from '../../apps/api/scripts/seedDemoContent.ts';
import { createApp } from '../../apps/api/src/app.ts';
import { connectDatabase } from '../../apps/api/src/database.ts';
import { createCloudinaryMediaService } from '../../apps/api/src/media.ts';
import { startChangeFeed } from '../../apps/api/src/realtime.ts';
import { publishRecords } from '../../apps/api/src/season.ts';

const replicaSet = await MongoMemoryReplSet.create({ replSet: { storageEngine: 'wiredTiger' } });
await connectDatabase(replicaSet.getUri('e2e'));
await seedDemoContent();
await publishRecords(demoRecords);

/** Every published delta. The test fixture passes them on to the pages, as Pusher would. */
const published: Delta[] = [];
await startChangeFeed(async (deltas) => void published.push(...deltas));

const media = createCloudinaryMediaService({ cloudName: 'e2e', apiKey: 'e2e-key', apiSecret: 'e2e-secret' });
const server = express();
server.get('/e2e/deltas', (req, res) => void res.json(published.slice(Number(req.query.from))));
server.post('/e2e/matchday/:id', async (req, res) => {
  const update = demoUpdates.find(({ id }) => id === req.params.id);
  res.json(update ? await publishRecords(update.records) : null);
});
server.use(
  createApp({
    clientOrigin: process.env.CLIENT_ORIGIN ?? '',
    moderatorUids: new Set(['mod-uid']),
    verifyToken: async (token) => {
      const [, payload, signature] = token.split('.');
      if (signature !== 'e2e-signature') throw new Error('invalid token');
      const { sub, email } = JSON.parse(Buffer.from(payload ?? '', 'base64url').toString()) as Record<string, string>;
      return { uid: String(sub), name: String(email).split('@')[0] ?? 'member' };
    },
    media: { ...media, findAsset: async (id) => ({ url: `${media.deliveryPrefix}image/upload/v1/${id}.png`, format: 'png', bytes: 1024 }) },
    webRoot: path.join(import.meta.dirname, '../../apps/web/dist-e2e'),
  }),
);
server.listen(Number(process.env.PORT));
