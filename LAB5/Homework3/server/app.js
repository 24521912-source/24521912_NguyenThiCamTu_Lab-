import express from 'express';
import mongoose from 'mongoose';

import {
  initializeApp,
  getApps,
  cert,
} from 'firebase-admin/app';

import { getAuth } from 'firebase-admin/auth';

import { createApp } from './src/app.js';
import { getPusher } from './src/config/pusher.js';
import { messageRepository } from './src/repositories/messageRepository.js';
import { buildMessageEvent } from './src/services/messageStream.js';

const REQUIRED_ENV = [
  'FIREBASE_SERVICE_ACCOUNT_JSON',
  'MONGODB_URI',
  'PUSHER_APP_ID',
  'PUSHER_KEY',
  'PUSHER_SECRET',
  'PUSHER_CLUSTER',
];

const app = express();

let initialization;

async function initializeServices() {
  if (!initialization) {
    initialization = (async () => {
      const missing = REQUIRED_ENV.filter(
        (name) => !process.env[name]?.trim(),
      );

      if (missing.length) {
        throw new Error(`Missing environment variables: ${missing.join(', ')}`);
      }

      if (!getApps().length) {
        initializeApp({
          credential: cert(
            JSON.parse(
              process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
            ),
          ),
        });
      }

      await mongoose.connect(process.env.MONGODB_URI, {
        dbName: 'homework3_chat',
        serverSelectionTimeoutMS: 5000,
      });
    })().catch((error) => {
      initialization = null;
      throw error;
    });
  }

  return initialization;
}

app.use(async (req, res, next) => {
  try {
    await initializeServices();
    next();
  } catch (error) {
    // Only the error name/message goes to Vercel logs, never the env values.
    console.error(`Service initialization failed: ${error.name}: ${error.message}`);

    res.status(503).json({
      error: 'SERVICE_UNAVAILABLE',
    });
  }
});

// Serverless functions cannot keep a Change Stream open, so publish
// to Pusher right after the insert instead.
const serverlessMessageRepository = {
  ...messageRepository,

  async createMessage(input) {
    const message = await messageRepository.createMessage(input);
    const event = buildMessageEvent({
      operationType: 'insert',
      fullDocument: message,
    });

    try {
      await getPusher().trigger(event.channel, event.event, event.data);
    } catch {
      console.error('Pusher publish failed.');
    }

    return message;
  },
};

app.use(createApp({
  verifyIdToken: (token) =>
    getAuth().verifyIdToken(token, true),
  messageRepository: serverlessMessageRepository,
}));

export default app;
