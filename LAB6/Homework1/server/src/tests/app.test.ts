import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createTestApp } from './helpers.js';

const app = createTestApp();

describe('application shell', () => {
  it('reports health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('allows only the configured browser origin', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.test');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it.each([
    ['malformed JSON', '{"mimeType":', 400],
    ['a body over 16 kB', JSON.stringify({ caption: 'x'.repeat(20_000) }), 413],
  ])('answers %s with a safe JSON error', async (_label, body, status) => {
    const res = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', 'Bearer alice-token')
      .set('Content-Type', 'application/json')
      .send(body);
    expect(res.status).toBe(status);
    expect(Object.keys(res.body)).toEqual(['error']);
  });

  it('answers unknown routes with a JSON 404', async () => {
    const res = await request(app).get('/api/v2/unknown');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});
