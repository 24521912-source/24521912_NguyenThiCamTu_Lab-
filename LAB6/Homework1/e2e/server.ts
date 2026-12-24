/**
 * The real Express application and a real temporary MongoDB, with the three external
 * services replaced: Firebase token verification, the Cloudinary asset lookup and Pusher.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';

import { createApp } from '../server/src/app.ts';
import { connectDatabase } from '../server/src/config/database.ts';
import { Post } from '../server/src/models/Post.ts';
import { createCloudinaryMediaService } from '../server/src/services/media.ts';

const mongo = await MongoMemoryServer.create();
await connectDatabase(mongo.getUri());

const media = createCloudinaryMediaService({ cloudName: 'e2e', apiKey: 'e2e-key', apiSecret: 'e2e-secret' });

await Post.create({
  authorUid: 'seed-user',
  username: 'seed_member',
  caption: 'Sample post from the test database',
  mediaUrl: `${media.deliveryPrefix}v1/seed.png`,
});

const app = createApp({
  clientOrigin: process.env.CLIENT_ORIGIN ?? '',
  verifyToken: async (token) => {
    const [, payload, signature] = token.split('.');
    if (signature !== 'e2e-signature') throw new Error('invalid token');
    const { sub, email } = JSON.parse(Buffer.from(payload ?? '', 'base64url').toString()) as Record<string, string>;
    return { uid: String(sub), username: String(email).split('@')[0] ?? 'member' };
  },
  media: {
    ...media,
    findAsset: async (publicId) => ({ url: `${media.deliveryPrefix}v1/${publicId}.png`, format: 'png', bytes: 1024 }),
  },
  publishPost: null,
});

app.listen(Number(process.env.PORT), '127.0.0.1');
