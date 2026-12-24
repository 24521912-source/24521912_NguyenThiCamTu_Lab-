import { createApp } from './app.ts';
import { createFirebaseTokenVerifier } from './auth.ts';
import { connectDatabase, disconnectDatabase } from './database.ts';
import { loadServerConfig } from './env.ts';
import { createCloudinaryMediaService } from './media.ts';
import { createPusherPublisher, startChangeFeed } from './realtime.ts';

const config = loadServerConfig();

// Requests are accepted only after the database connection succeeded.
await connectDatabase(config.MONGODB_URI).catch((error: unknown) => {
  console.error('MongoDB connection failed:', error instanceof Error ? error.message : 'unknown error');
  process.exit(1);
});

if (!config.storage) console.warn('CLOUDINARY_* is not set: media uploads are disabled.');
if (!config.pusher) console.warn('PUSHER_* is not set: live updates are disabled.');

const feed = config.pusher && (await startChangeFeed(createPusherPublisher(config.pusher)));

const app = createApp({
  clientOrigin: config.CLIENT_ORIGIN,
  verifyToken: createFirebaseTokenVerifier(config.FIREBASE_PROJECT_ID),
  moderatorUids: config.MODERATOR_UIDS,
  media: config.storage && createCloudinaryMediaService(config.storage),
});

const server = app.listen(config.PORT, config.HOST, (error?: Error) => {
  if (error) throw error;
  console.log(`API listening on http://${config.HOST}:${config.PORT}`);
});

function shutdown() {
  server.close(async () => {
    await feed?.close();
    await disconnectDatabase();
    process.exit(0);
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
