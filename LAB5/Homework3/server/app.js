import express from 'express';
import mongoose from 'mongoose';

import {
  initializeApp,
  getApps,
  cert,
} from 'firebase-admin/app';

import { getAuth } from 'firebase-admin/auth';

import { createApp } from './src/app.js';

const app = express();

let initialization;

async function initializeServices() {
  if (!initialization) {
    initialization = (async () => {
      if (!getApps().length) {
        initializeApp({
          credential: cert(
            JSON.parse(
              process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
            ),
          ),
        });
      }

      await mongoose.connect(process.env.MONGODB_URI);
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
  } catch {
    res.status(503).json({
      error: 'SERVICE_UNAVAILABLE',
    });
  }
});

app.use(createApp({
  verifyIdToken: (token) =>
    getAuth().verifyIdToken(token, true),
}));

export default app;