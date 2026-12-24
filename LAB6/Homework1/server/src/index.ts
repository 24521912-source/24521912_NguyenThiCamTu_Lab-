import { existsSync } from 'node:fs';

import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { loadServerConfig } from './config/env.js';
import { createFirebaseTokenVerifier } from './config/firebase.js';
import { createPusher } from './config/pusher.js';
import { createCloudinaryMediaService } from './services/media.js';
import { createPostPublisher } from './services/realtime.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const config = loadServerConfig();

// Requests are accepted only after the database connection succeeded.
await connectDatabase(config.MONGODB_URI).catch((error: unknown) => {
  console.error('MongoDB connection failed:', error instanceof Error ? error.message : 'unknown error');
  process.exit(1);
});

if (!config.storage) console.warn('CLOUDINARY_* is not set: media uploads are disabled.');
if (!config.pusher) console.warn('PUSHER_* is not set: live updates are disabled.');

const app = createApp({
  clientOrigin: config.CLIENT_ORIGIN,
  verifyToken: createFirebaseTokenVerifier(config.FIREBASE_PROJECT_ID),
  media: config.storage && createCloudinaryMediaService(config.storage),
  publishPost: config.pusher && createPostPublisher(createPusher(config.pusher)),
});

const server = app.listen(config.PORT, '127.0.0.1', (error?: Error) => {
  if (error) throw error;
  console.log(`API listening on http://127.0.0.1:${config.PORT}`);
});

function shutdown() {
  server.close(() => void disconnectDatabase().then(() => process.exit(0)));
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
