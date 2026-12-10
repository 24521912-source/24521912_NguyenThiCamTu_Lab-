import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { createApp } from '../src/app.js';

const app = createApp();

test('GET /api/health returns the expected service status', async () => {
  const response = await request(app).get('/api/health');

  assert.equal(response.status, 200);

  assert.deepEqual(response.body, {
    status: 'ok',
    service: 'homework3-chat-api',
  });
});

test('unknown endpoints return a structured 404 response', async () => {
  const response = await request(app).get('/api/unknown');

  assert.equal(response.status, 404);
  assert.equal(response.body.error, 'NOT_FOUND');
});

test('malformed JSON returns a structured 400 response', async () => {
  const response = await request(app)
    .post('/api/messages')
    .set('Content-Type', 'application/json')
    .send('{"text":');

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'INVALID_JSON');
});

test('oversized JSON payloads are rejected', async () => {
  const response = await request(app)
    .post('/api/messages')
    .send({
      text: 'a'.repeat(20 * 1024),
    });

  assert.equal(response.status, 413);
  assert.equal(response.body.error, 'PAYLOAD_TOO_LARGE');
});

test('the server does not expose the Express identification header', async () => {
  const response = await request(app).get('/api/health');

  assert.equal(response.headers['x-powered-by'], undefined);
});