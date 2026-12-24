import { healthSchema } from '@s3t/contracts';
import request from 'supertest';
import { expect, it } from 'vitest';

import { createApp } from '../src/app.ts';

const origin = 'http://localhost:5273';

it('reports health and allows only the configured browser origin', async () => {
  const response = await request(createApp({ clientOrigin: origin })).get('/api/health').set('Origin', 'https://evil.example');
  expect(healthSchema.parse(response.body)).toEqual({ status: 'ok' });
  expect(response.headers['access-control-allow-origin']).toBe(origin);
});
