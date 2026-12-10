import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import express from 'express';
import request from 'supertest';

import {
  createApp,
} from '../server/app.js';

import {
  createReadRateLimiter,
  READ_RATE_LIMIT,
  READ_RATE_WINDOW_MS,
} from '../server/middleware/readRateLimiter.js';

const TELEMETRY_PATH =
  '/api/v2/reels/reel-001/telemetry';

const TIMELINE_PATH =
  '/api/v2/reels/reel-001/timeline';

describe('Read-only rate limiting', () => {
  let app;
  let currentTime;

  beforeEach(() => {
    currentTime = 1_800_000_000_000;

    app = createApp({
      now: () => currentTime,
    });
  });

  async function consumeQuota() {
    for (
      let index = 0;
      index < READ_RATE_LIMIT;
      index += 1
    ) {
      const path =
        index % 2 === 0
          ? TELEMETRY_PATH
          : TIMELINE_PATH;

      await request(app)
        .get(path)
        .expect(200);
    }
  }

  it('uses the required default rate-limit policy', () => {
    expect(READ_RATE_LIMIT).toBe(100);

    expect(READ_RATE_WINDOW_MS)
      .toBe(60_000);
  });

  it('reports the remaining request quota', async () => {
    const response = await request(app)
      .get(TELEMETRY_PATH);

    expect(response.status).toBe(200);

    expect(
      response.headers['x-ratelimit-limit'],
    ).toBe('100');

    expect(
      response.headers['x-ratelimit-remaining'],
    ).toBe('99');
  });

  it('shares the quota between telemetry and timeline', async () => {
    const first = await request(app)
      .get(TELEMETRY_PATH);

    const second = await request(app)
      .get(TIMELINE_PATH);

    expect(
      first.headers['x-ratelimit-remaining'],
    ).toBe('99');

    expect(
      second.headers['x-ratelimit-remaining'],
    ).toBe('98');
  });

  it('allows request 100 and rejects request 101', async () => {
    await consumeQuota();

    const response = await request(app)
      .get(TELEMETRY_PATH);

    expect(response.status).toBe(429);

    expect(response.body.error.code)
      .toBe('RATE_LIMIT_EXCEEDED');

    expect(
      response.headers['x-ratelimit-remaining'],
    ).toBe('0');

    expect(response.headers['retry-after'])
      .toBe('60');
  });

  it('rejects both read endpoints after quota exhaustion', async () => {
    await consumeQuota();

    await request(app)
      .get(TELEMETRY_PATH)
      .expect(429);

    await request(app)
      .get(TIMELINE_PATH)
      .expect(429);
  });

  it('does not reset the quota before the window expires', async () => {
    await consumeQuota();

    currentTime += 59_999;

    const response = await request(app)
      .get(TELEMETRY_PATH);

    expect(response.status).toBe(429);

    expect(response.headers['retry-after'])
      .toBe('1');
  });

  it('resets the quota after exactly 60 seconds', async () => {
    await consumeQuota();

    currentTime += 60_000;

    const response = await request(app)
      .get(TIMELINE_PATH);

    expect(response.status).toBe(200);

    expect(
      response.headers['x-ratelimit-remaining'],
    ).toBe('99');
  });

  it('counts invalid requests against the read quota', async () => {
    const invalid = await request(app)
      .get('/api/v2/reels/invalid%20id/telemetry');

    expect(invalid.status).toBe(400);

    const valid = await request(app)
      .get(TIMELINE_PATH);

    expect(
      valid.headers['x-ratelimit-remaining'],
    ).toBe('98');
  });

  it('does not apply the read quota to health and listing', async () => {
    await consumeQuota();

    await request(app)
      .get('/api/v2/health')
      .expect(200);

    await request(app)
      .get('/api/v2/reels')
      .expect(200);
  });

  it('does not trust a client-provided forwarded IP', async () => {
    const first = await request(app)
      .get(TELEMETRY_PATH)
      .set('X-Forwarded-For', '192.0.2.1');

    const second = await request(app)
      .get(TIMELINE_PATH)
      .set('X-Forwarded-For', '192.0.2.2');

    expect(
      first.headers['x-ratelimit-remaining'],
    ).toBe('99');

    expect(
      second.headers['x-ratelimit-remaining'],
    ).toBe('98');
  });

  it('supports an independently configured limiter', async () => {
    const testApp = express();

    testApp.use(
      createReadRateLimiter({
        limit: 2,
        windowMs: 1000,
        now: () => currentTime,
      }),
    );

    testApp.get('/', (_request, response) => {
      response.json({
        status: 'ok',
      });
    });

    await request(testApp)
      .get('/')
      .expect(200);

    await request(testApp)
      .get('/')
      .expect(200);

    await request(testApp)
      .get('/')
      .expect(429);

    currentTime += 1000;

    await request(testApp)
      .get('/')
      .expect(200);
  });

  it('rejects invalid rate-limit configuration', () => {
    expect(() =>
      createReadRateLimiter({
        limit: 0,
      }),
    ).toThrow(TypeError);

    expect(() =>
      createReadRateLimiter({
        windowMs: -1,
      }),
    ).toThrow(TypeError);
  });
});