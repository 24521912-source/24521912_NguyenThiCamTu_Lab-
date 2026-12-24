import { createApp } from './app.ts';
import { createFirebaseTokenVerifier } from './auth/firebase.ts';
import { connectDatabase, disconnectDatabase } from './config/database.ts';
import { loadServerConfig } from './config/env.ts';
import { createPusherGateway } from './services/pusher.publisher.ts';

const config = loadServerConfig();

// Requests are accepted only after the database is connected and its indexes exist.
await connectDatabase(config.MONGODB_URI).catch((error: unknown) => {
  console.error('MongoDB connection failed:', error instanceof Error ? error.message : 'unknown error');
  process.exit(1);
});

if (!config.pusher) console.warn('PUSHER_* is not set: live updates are disabled.');

const app = createApp({
  verifyToken: createFirebaseTokenVerifier(config.FIREBASE_PROJECT_ID),
  realtime: config.pusher && createPusherGateway(config.pusher),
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
