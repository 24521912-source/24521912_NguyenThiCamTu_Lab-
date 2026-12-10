import { describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../server/app.js';

describe('Evidence API scaffold', () => {
  const app = createApp();

  it('returns a successful health response', async () => {
    const response = await request(app)
      .get('/api/v2/health');

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      status: 'ok',
      service: 'evidence-copilot-api',
    });
  });

  it('returns a structured error for unknown endpoints', async () => {
    const response = await request(app)
      .get('/api/v2/unknown');

    expect(response.status).toBe(404);

    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'The requested API endpoint does not exist.',
      },
    });
  });

  it('does not expose the Express identification header', async () => {
    const response = await request(app)
      .get('/api/v2/health');

    expect(
      response.headers['x-powered-by'],
    ).toBeUndefined();
  });
});