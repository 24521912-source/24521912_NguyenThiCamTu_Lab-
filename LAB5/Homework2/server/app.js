import express from 'express';

import {
  createEvidenceRouter,
} from './routes/evidenceRoutes.js';

export function createApp({
  repository,
  now = Date.now,
} = {}) {
  const app = express();

  app.disable('x-powered-by');

  app.set('trust proxy', false);

  app.use(
    express.json({
      limit: '32kb',
    }),
  );

  app.get(
    '/api/v2/health',
    (_request, response) => {
      response.status(200).json({
        status: 'ok',
        service: 'evidence-copilot-api',
      });
    },
  );

  app.use(
    '/api/v2/reels',
    createEvidenceRouter({
      repository,
      now,
    }),
  );

  app.use('/api', (_request, response) => {
    response.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message:
          'The requested API endpoint does not exist.',
      },
    });
  });

  app.use(
    (error, _request, response, next) => {
      if (response.headersSent) {
        return next(error);
      }

      if (error.status === 413) {
        return response.status(413).json({
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message:
              'The request payload is too large.',
          },
        });
      }

      if (
        error instanceof URIError ||
        error.status === 400
      ) {
        return response.status(400).json({
          error: {
            code: 'INVALID_REQUEST',
            message:
              'The request could not be parsed.',
          },
        });
      }

      return response.status(500).json({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message:
            'An unexpected server error occurred.',
        },
      });
    },
  );

  return app;
}