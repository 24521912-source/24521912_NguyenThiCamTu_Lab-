import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fetchEvidencePage,
  fetchTelemetry,
  fetchTimeline,
} from '../src/services/evidenceApi.js';

function jsonResponse(
  payload,
  status = 200,
) {
  return {
    ok: status >= 200 && status < 300,
    status,

    json: async () => payload,
  };
}

describe('Evidence API client', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();

    vi.stubGlobal(
      'fetch',
      fetchMock,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests evidence with pagination parameters', async () => {
    const payload = {
      items: [],

      pagination: {
        page: 2,
        limit: 5,
      },
    };

    fetchMock.mockResolvedValue(
      jsonResponse(payload),
    );

    const result =
      await fetchEvidencePage({
        page: 2,
        limit: 5,
      });

    expect(fetchMock)
      .toHaveBeenCalledWith(
        '/api/v2/reels?page=2&limit=5',
        expect.objectContaining({
          method: 'GET',
          cache: 'no-store',
        }),
      );

    expect(result).toEqual(payload);
  });

  it('forwards the abort signal to the telemetry request', async () => {
    const controller =
      new AbortController();

    fetchMock.mockResolvedValue(
      jsonResponse({
        reelId: 'reel-001',
        telemetry: null,
        fpsStabilityPercent: null,
      }),
    );

    await fetchTelemetry(
      'reel-001',
      {
        signal: controller.signal,
      },
    );

    expect(fetchMock)
      .toHaveBeenCalledWith(
        '/api/v2/reels/reel-001/telemetry',
        expect.objectContaining({
          signal: controller.signal,
        }),
      );
  });

  it('requests the selected evidence timeline', async () => {
    const payload = {
      reelId: 'reel-002',

      timeline: {
        banLog: [],
        handcam: [],
      },
    };

    fetchMock.mockResolvedValue(
      jsonResponse(payload),
    );

    expect(
      await fetchTimeline('reel-002'),
    ).toEqual(payload);

    expect(fetchMock)
      .toHaveBeenCalledWith(
        '/api/v2/reels/reel-002/timeline',
        expect.objectContaining({
          method: 'GET',
        }),
      );
  });

  it('rejects malformed reel IDs before making a request', async () => {
    await expect(
      fetchTelemetry('../reel-001'),
    ).rejects.toMatchObject({
      code: 'INVALID_REEL_ID',
    });

    expect(fetchMock)
      .not.toHaveBeenCalled();
  });

  it('rejects invalid pagination before making a request', async () => {
    await expect(
      fetchEvidencePage({
        page: 0,
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_PAGINATION',
    });

    expect(fetchMock)
      .not.toHaveBeenCalled();
  });

  it('preserves structured rate-limit errors', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Read request limit exceeded.',
            retryAfterSeconds: 30,
          },
        },
        429,
      ),
    );

    await expect(
      fetchTelemetry('reel-001'),
    ).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfterSeconds: 30,
    });
  });

  it('normalizes network failures', async () => {
    fetchMock.mockRejectedValue(
      new TypeError('Failed to fetch'),
    );

    await expect(
      fetchEvidencePage(),
    ).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('rejects responses for a different evidence record', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        reelId: 'reel-002',
        telemetry: null,
        fpsStabilityPercent: null,
      }),
    );

    await expect(
      fetchTelemetry('reel-001'),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('preserves aborted request errors', async () => {
    const error = new DOMException(
      'Request aborted',
      'AbortError',
    );

    fetchMock.mockRejectedValue(error);

    await expect(
      fetchEvidencePage(),
    ).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});