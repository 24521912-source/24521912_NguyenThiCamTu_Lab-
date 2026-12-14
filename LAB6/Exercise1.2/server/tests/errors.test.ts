import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { errorHandler, HttpError } from '../src/middleware/errors.js';
import { createTestDeps } from './helpers.js';

const SECRET = 'mongodb://admin:hunter2@db.internal:27017/prod';

describe('centralized error middleware', () => {
  it('receives a rejected promise from an async route without try/catch and hides details', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const deps = createTestDeps();
    deps.storage.createUploadUrl.mockRejectedValue(new Error(`signer unavailable: ${SECRET}`));

    const res = await request(createApp(deps))
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer alice-token')
      .send({ mimeType: 'image/png', size: 10 });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
    expect(res.text).not.toContain('hunter2');
    expect(res.text).not.toMatch(/at .+\.ts/);
    // The real error is still logged server-side for operators.
    expect(errors).toHaveBeenCalledOnce();
  });

  it('maps HttpError to its status with a JSON body', async () => {
    const app = express();
    app.get('/boom', async () => {
      throw new HttpError(409, 'Conflict here', { field: ['bad'] });
    });
    app.use(errorHandler);

    const res = await request(app).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Conflict here', issues: { field: ['bad'] } });
  });

  it('rejects JSON bodies over the 16 KB limit with 413 before reaching handlers', async () => {
    const deps = createTestDeps();

    const res = await request(createApp(deps))
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer alice-token')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ mimeType: 'image/png', size: 10, pad: 'x'.repeat(20 * 1024) }));

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: 'Request body too large' });
    expect(deps.storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it('returns a consistent 400 body for malformed JSON', async () => {
    const res = await request(createApp(createTestDeps()))
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer alice-token')
      .set('Content-Type', 'application/json')
      .send('{"mimeType":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid request body' });
  });

  it('delegates to Express when headers were already sent', async () => {
    const app = express();
    app.get('/partial', async (_req, res) => {
      res.status(200).write('partial');
      throw new Error('failed mid-stream');
    });
    app.use(errorHandler);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Express's final handler destroys the socket instead of sending a second response.
    await expect(request(app).get('/partial')).rejects.toThrow();
    expect(errors).not.toHaveBeenCalled();
  });
});
