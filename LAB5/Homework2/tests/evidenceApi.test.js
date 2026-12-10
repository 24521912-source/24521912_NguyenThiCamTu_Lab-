import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import request from 'supertest';

import {
  createApp,
} from '../server/app.js';

import {
  createEvidenceRepository,
} from '../server/services/evidenceRepository.js';

describe('Evidence REST API', () => {
  let app;
  let repository;

  beforeEach(() => {
    repository = createEvidenceRepository();

    app = createApp({
      repository,
    });
  });

  describe('Evidence listing', () => {
    it('returns a paginated evidence list', async () => {
      const response = await request(app)
        .get('/api/v2/reels');

      expect(response.status).toBe(200);

      expect(response.body.items)
        .toHaveLength(3);

      expect(response.body.pagination)
        .toEqual({
          page: 1,
          limit: 10,
          total: 3,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        });
    });

    it('returns evidence summaries without raw telemetry', async () => {
      const response = await request(app)
        .get('/api/v2/reels');

      const item = response.body.items[0];

      expect(item.id).toBe('reel-001');

      expect(item.telemetryAvailable)
        .toBe(true);

      expect(item.provenance.kind)
        .toBe('synthetic');

      expect(item).not.toHaveProperty(
        'telemetry',
      );

      expect(item).not.toHaveProperty(
        'timeline',
      );
    });

    it('supports the first page with a custom limit', async () => {
      const response = await request(app)
        .get('/api/v2/reels?page=1&limit=2');

      expect(response.status).toBe(200);

      expect(response.body.items)
        .toHaveLength(2);

      expect(response.body.pagination.hasNext)
        .toBe(true);

      expect(response.body.pagination.totalPages)
        .toBe(2);
    });

    it('returns the remaining evidence on page two', async () => {
      const response = await request(app)
        .get('/api/v2/reels?page=2&limit=2');

      expect(response.status).toBe(200);

      expect(response.body.items)
        .toHaveLength(1);

      expect(response.body.items[0].id)
        .toBe('reel-003');

      expect(response.body.pagination.hasNext)
        .toBe(false);

      expect(response.body.pagination.hasPrevious)
        .toBe(true);
    });

    it('returns an empty list beyond the final page', async () => {
      const response = await request(app)
        .get('/api/v2/reels?page=10&limit=2');

      expect(response.status).toBe(200);

      expect(response.body.items)
        .toEqual([]);
    });

    it.each([
      '?page=0',
      '?page=-1',
      '?page=abc',
      '?page=1.5',
      '?page=1000001',
      '?limit=0',
      '?limit=51',
      '?page=1&page=2',
      '?unexpected=true',
    ])('rejects invalid pagination %s', async (query) => {
      const response = await request(app)
        .get(`/api/v2/reels${query}`);

      expect(response.status).toBe(400);

      expect(response.body.error.code)
        .toBe('INVALID_PAGINATION');
    });
  });

  describe('Telemetry endpoint', () => {
    it('returns complete telemetry and measurement units', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-001/telemetry');

      expect(response.status).toBe(200);

      expect(response.body.reelId)
        .toBe('reel-001');

      expect(response.body.fpsStabilityPercent)
        .toBe(75);

      expect(
        response.body.telemetry
          .verticalRecoilAngleDegrees,
      ).toBe(2.4);

      expect(
        response.body.telemetry
          .desyncMilliseconds,
      ).toBe(18);

      expect(response.body.units)
        .toEqual({
          targetFps: 'fps',
          frameDeltaMilliseconds: 'ms',
          verticalRecoilAngleDegrees: 'degrees',
          desyncMilliseconds: 'ms',
          fpsStabilityPercent: '%',
        });

      expect(
        response.body
          .fpsStabilityToleranceMilliseconds,
      ).toBe(2);

      expect(response.body.provenance.kind)
        .toBe('synthetic');
    });

    it('preserves missing individual measurements', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-002/telemetry');

      expect(response.status).toBe(200);

      expect(
        response.body.telemetry
          .verticalRecoilAngleDegrees,
      ).toBeNull();

      expect(response.body.fpsStabilityPercent)
        .toBe(100);
    });

    it('returns null when telemetry is unavailable', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-003/telemetry');

      expect(response.status).toBe(200);

      expect(response.body.telemetry)
        .toBeNull();

      expect(response.body.fpsStabilityPercent)
        .toBeNull();
    });

    it('rejects malformed reel identifiers', async () => {
      const response = await request(app)
        .get('/api/v2/reels/invalid%20id/telemetry');

      expect(response.status).toBe(400);

      expect(response.body.error.code)
        .toBe('INVALID_REEL_ID');
    });

    it('returns not found for unknown evidence', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-999/telemetry');

      expect(response.status).toBe(404);

      expect(response.body.error.code)
        .toBe('EVIDENCE_NOT_FOUND');
    });

    it('marks synthetic telemetry limitations', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-001/telemetry');

      expect(response.body.limitations)
        .toContain(
          'Synthetic demonstration data is not a verified real-world measurement.',
        );
    });
  });

  describe('Timeline endpoint', () => {
    it('returns source timestamps without changing them', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-001/timeline');

      expect(response.status).toBe(200);

      const { banLog, handcam } =
        response.body.timeline;

      expect(banLog[0].eventId)
        .toBe('event-001');

      expect(handcam[0].eventId)
        .toBe('event-001');

      expect(banLog[0].timestamp)
        .toBe('2026-12-01T10:00:00+07:00');

      expect(handcam[0].timestamp)
        .toBe('2026-12-01T10:00:00.250+07:00');
    });

    it('preserves unmatched timeline events', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-002/timeline');

      expect(response.status).toBe(200);

      const { banLog, handcam } =
        response.body.timeline;

      expect(banLog[0].eventId)
        .not.toBe(handcam[0].eventId);
    });

    it('returns empty arrays for unavailable timeline data', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-003/timeline');

      expect(response.status).toBe(200);

      expect(response.body.timeline)
        .toEqual({
          banLog: [],
          handcam: [],
        });
    });

    it('rejects malformed reel identifiers', async () => {
      const response = await request(app)
        .get('/api/v2/reels/invalid%20id/timeline');

      expect(response.status).toBe(400);

      expect(response.body.error.code)
        .toBe('INVALID_REEL_ID');
    });

    it('returns not found for unknown evidence', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-999/timeline');

      expect(response.status).toBe(404);

      expect(response.body.error.code)
        .toBe('EVIDENCE_NOT_FOUND');
    });
  });

  describe('Read-only behavior', () => {
    it('does not modify stored evidence during read operations', async () => {
      const before = repository.listEvidence();

      await request(app)
        .get('/api/v2/reels')
        .expect(200);

      await request(app)
        .get('/api/v2/reels/reel-001/telemetry')
        .expect(200);

      await request(app)
        .get('/api/v2/reels/reel-001/timeline')
        .expect(200);

      expect(repository.listEvidence())
        .toEqual(before);
    });

    it('does not expose a write endpoint', async () => {
      const response = await request(app)
        .post('/api/v2/reels/reel-001/telemetry')
        .send({
          desyncMilliseconds: 999,
        });

      expect(response.status).toBe(404);

      expect(
        repository.getEvidenceById('reel-001')
          .telemetry.desyncMilliseconds,
      ).toBe(18);
    });

    it('prevents caching of evidence API responses', async () => {
      const response = await request(app)
        .get('/api/v2/reels/reel-001/telemetry');

      expect(response.headers['cache-control'])
        .toBe('no-store');
    });
  });

  it('returns a structured error for unexpected repository failures', async () => {
    const failingApp = createApp({
      repository: {
        listEvidence() {
          throw new Error('Internal test failure');
        },
      },
    });

    const response = await request(failingApp)
      .get('/api/v2/reels');

    expect(response.status).toBe(500);

    expect(response.body.error.code)
      .toBe('INTERNAL_SERVER_ERROR');

    expect(response.body.error.message)
      .not.toContain('Internal test failure');
  });
});