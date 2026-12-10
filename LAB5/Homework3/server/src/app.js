import express from 'express';
import { fileURLToPath } from 'node:url';

import {
  createVerifyFirebaseToken,
} from '../middleware/verifyFirebaseToken.js';

import {
  createRoomRouter,
} from './routes/roomRoutes.js';

import {
  createPusherRouter,
} from './routes/pusherRoutes.js';

import {
  messageRepository as defaultMessageRepository,
} from './repositories/messageRepository.js';

import {
  getPusher,
} from './config/pusher.js';

export function createApp({
  verifyIdToken,
  messageRepository = defaultMessageRepository,
  authorizeChannel = (socketId, channel) =>
    getPusher().authorizeChannel(socketId, channel),
} = {}) {
  const app = express();

  const requireAuth = createVerifyFirebaseToken({
    verifyIdToken,
  });

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'homework3-chat-api',
    });
  });

  app.get(
    '/api/auth/me',
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    requireAuth,
    (req, res) => {
      res.status(200).json({ user: req.user });
    },
  );

  app.use(
    '/api/rooms',
    createRoomRouter({
      requireAuth,
      messageRepository,
    }),
  );

  app.use(
    '/api/pusher',
    createPusherRouter({
      requireAuth,
      authorizeChannel,
    }),
  );

  if (process.env.SERVE_CLIENT === 'true') {
    const clientPath = fileURLToPath(
      new URL('../../client/dist/', import.meta.url),
    );

    app.use(express.static(clientPath));
  }

  app.use((req, res) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: 'The requested endpoint does not exist.',
    });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: 'INVALID_JSON',
        message: 'The request contains invalid JSON.',
      });
    }

    if (error.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'PAYLOAD_TOO_LARGE',
        message: 'The request body exceeds the allowed size.',
      });
    }

    console.error('An unexpected request error occurred.');

    return res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
    });
  });

  return app;
}