import request from 'supertest';
import { expect, it } from 'vitest';

import { createApp } from '../../src/server/app.ts';

const app = createApp({ verifyToken: async () => Promise.reject(new Error('unused')), realtime: null });

it('answers the health check', async () => {
  const res = await request(app).get('/api/health');

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok' });
});
