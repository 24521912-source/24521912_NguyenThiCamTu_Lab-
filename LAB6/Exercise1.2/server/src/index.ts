import { existsSync } from 'node:fs';

import mongoose from 'mongoose';

import { createApp } from './app.js';
import { loadServerConfig } from './config/env.js';
import { createFirebaseTokenVerifier } from './config/firebase.js';
import { createR2Storage } from './storage/r2.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const config = loadServerConfig();

await mongoose.connect(config.MONGODB_URI);

const app = createApp({
  verifyToken: createFirebaseTokenVerifier(config.FIREBASE_PROJECT_ID),
  storage: createR2Storage({
    endpoint: config.STORAGE_ENDPOINT,
    accessKeyId: config.R2_ACCESS_KEY_ID,
    secretAccessKey: config.R2_SECRET_ACCESS_KEY,
    bucket: config.R2_BUCKET,
    uploadUrlTtlSeconds: config.UPLOAD_URL_TTL_SECONDS,
  }),
  cdnBaseUrl: config.CDN_BASE_URL,
});

// Traffic is accepted only after the awaited connection above succeeded.
const server = app.listen(config.PORT, '127.0.0.1', () => {
  console.log(`API listening on http://127.0.0.1:${config.PORT}`);
});

function shutdown() {
  server.close(() => {
    void mongoose.disconnect().then(() => process.exit(0));
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
