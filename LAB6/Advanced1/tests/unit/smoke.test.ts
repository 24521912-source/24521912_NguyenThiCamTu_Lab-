import request from 'supertest';
import { expect, it } from 'vitest';

import { createApp } from '../../src/server/app.ts';

it('answers the health check', async () => {
  const res = await request(createApp()).get('/api/health');

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok' });
});
