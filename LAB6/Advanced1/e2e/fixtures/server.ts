/**
 * The real API with a real temporary mongod and real Firebase Admin verification against the
 * Auth Emulator. Only the realtime provider is a fixture: it records events instead of
 * sending them. `/__test__` lets the tests look inside and expire sessions.
 */
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { createApp } from '../../src/server/app.ts';
import { TokenExpiredError } from '../../src/server/auth/auth.types.ts';
import { createFirebaseTokenVerifier } from '../../src/server/auth/firebase.ts';
import { connectDatabase } from '../../src/server/config/database.ts';
import { Post } from '../../src/server/models/Post.ts';
import { createPusherGateway } from '../../src/server/services/pusher.publisher.ts';
import type { Post as PostDto } from '../../src/shared/post.schema.ts';
import { API_PORT, PROJECT_ID, PUSHER } from './environment.ts';

const mongod = await MongoMemoryServer.create();
await connectDatabase(mongod.getUri());

const verifyWithFirebase = createFirebaseTokenVerifier(PROJECT_ID);
const seenTokens = new Map<string, Set<string>>();
const expiredTokens = new Set<string>();
const events: PostDto[] = [];

const host = express();

host.get('/__test__/records/:ownerUid', async (req, res) => {
  const { ownerUid } = req.params;
  res.json({
    records: await Post.find({ ownerUid }, { _id: 0, clientRequestId: 1, content: 1 }).lean(),
    events: events.filter((event) => event.ownerUid === ownerUid),
  });
});

host.post('/__test__/expire/:uid', (req, res) => {
  seenTokens.get(req.params.uid)?.forEach((token) => expiredTokens.add(token));
  res.sendStatus(204);
});

host.use(
  createApp({
    verifyToken: async (token) => {
      const user = await verifyWithFirebase(token);
      if (expiredTokens.has(token)) throw new TokenExpiredError();
      seenTokens.set(user.uid, (seenTokens.get(user.uid) ?? new Set()).add(token));
      return user;
    },
    realtime: {
      publishInserted: async (post) => void events.push(post),
      // Signing is offline, so the real Pusher SDK does it.
      authorizeChannel: createPusherGateway(PUSHER).authorizeChannel,
    },
  }),
);

host.listen(API_PORT, '127.0.0.1');
