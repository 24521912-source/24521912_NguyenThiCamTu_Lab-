import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import request from 'supertest';

import {
  createApp,
} from '../server/app.js';

import {
  createEvidenceRepository,
} from '../server/services/evidenceRepository.js';

import {
  queryEvidenceTelemetry,
  queryEvidenceTelemetryDefinition,
} from '../src/agent/tools/queryEvidenceTelemetry.js';

const TELEMETRY_PATH =
  '/api/v2/reels/reel-001/telemetry';

const TIMELINE_PATH =
  '/api/v2/reels/reel-001/timeline';

function jsonResponse(
  payload,
  status = 200,
) {
  return {
    ok: status >= 200 && status < 300,
    status,

    json: async () =>
      structuredClone(payload),
  };
}

describe('queryEvidenceTelemetry tool', () => {
  let app;
  let repository;
  let fetchMock;

  beforeEach(() => {
    repository =
      createEvidenceRepository();

    app = createApp({
      repository,
    });

    fetchMock = vi.fn(
      async (url) => {
        const response =
          await request(app).get(url);

        return jsonResponse(
          response.body,
          response.status,
        );
      },
    );

    vi.stubGlobal(
      'fetch',
      fetchMock,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('declares a strict read-only tool contract', () => {
    const definition =
      queryEvidenceTelemetryDefinition;

    expect(definition.name)
      .toBe('queryEvidenceTelemetry');

    expect(definition.readOnlyHint)
      .toBe(true);

    expect(definition.inputSchema.type)
      .toBe('object');

    expect(definition.inputSchema.required)
      .toEqual(['reelId']);

    expect(
      definition.inputSchema.additionalProperties,
    ).toBe(false);

    expect(
      definition.inputSchema.properties
        .reelId.maxLength,
    ).toBe(64);

    const pattern = new RegExp(
      definition.inputSchema.properties
        .reelId.pattern,
    );

    expect(pattern.test('reel-001'))
      .toBe(true);

    expect(pattern.test('reel-001\n'))
      .toBe(false);
  });

  it('returns complete structured telemetry', async () => {
    const result =
      await queryEvidenceTelemetry({
        reelId: 'reel-001',
      });

    expect(result.reelId)
      .toBe('reel-001');

    expect(result.provenance.kind)
      .toBe('synthetic');

    expect(result.fpsStabilityPercent)
      .toBe(75);

    expect(
      result.telemetry.targetFps,
    ).toBe(60);

    expect(
      result.telemetry
        .verticalRecoilAngleDegrees,
    ).toBe(2.4);

    expect(
      result.telemetry
        .desyncMilliseconds,
    ).toBe(18);

    expect(
      result.telemetry
        .frameDeltaMilliseconds,
    ).toEqual([
      16.5,
      17.1,
      20.2,
      16.8,
    ]);

    expect(result.units).toEqual({
      targetFps: 'fps',
      frameDeltaMilliseconds: 'ms',
      verticalRecoilAngleDegrees: 'degrees',
      desyncMilliseconds: 'ms',
      fpsStabilityPercent: '%',
    });

    expect(
      result.limitations,
    ).toContain(
      'Synthetic demonstration data is not a verified real-world measurement.',
    );

    expect(fetchMock)
      .toHaveBeenCalledWith(
        TELEMETRY_PATH,
        expect.objectContaining({
          method: 'GET',
          cache: 'no-store',
        }),
      );
  });

  it('preserves missing individual measurements', async () => {
    const result =
      await queryEvidenceTelemetry({
        reelId: 'reel-002',
      });

    expect(
      result.telemetry
        .verticalRecoilAngleDegrees,
    ).toBeNull();

    expect(result.fpsStabilityPercent)
      .toBe(100);
  });

  it('preserves completely unavailable telemetry', async () => {
    const result =
      await queryEvidenceTelemetry({
        reelId: 'reel-003',
      });

    expect(result.telemetry)
      .toBeNull();

    expect(result.fpsStabilityPercent)
      .toBeNull();
  });

  it.each([
    {
      name: 'null input',
      input: null,
    },
    {
      name: 'array input',
      input: [],
    },
    {
      name: 'missing reel ID',
      input: {},
    },
    {
      name: 'numeric reel ID',
      input: {
        reelId: 123,
      },
    },
    {
      name: 'empty reel ID',
      input: {
        reelId: '',
      },
    },
    {
      name: 'whitespace in reel ID',
      input: {
        reelId: 'reel 001',
      },
    },
    {
      name: 'path traversal input',
      input: {
        reelId: '../secret',
      },
    },
    {
      name: 'trailing newline',
      input: {
        reelId: 'reel-001\n',
      },
    },
    {
      name: 'oversized reel ID',
      input: {
        reelId: 'a'.repeat(65),
      },
    },
    {
      name: 'unexpected approval field',
      input: {
        reelId: 'reel-001',
        approved: true,
      },
    },
  ])('rejects $name before making an API request', async ({
    input,
  }) => {
    await expect(
      queryEvidenceTelemetry(input),
    ).rejects.toMatchObject({
      code: expect.stringMatching(
        /^(INVALID_TOOL_INPUT|INVALID_REEL_ID)$/,
      ),
    });

    expect(fetchMock)
      .not.toHaveBeenCalled();
  });

  it('rejects accessor properties without executing them', async () => {
    const getter = vi.fn(
      () => 'reel-001',
    );

    const input = {};

    Object.defineProperty(
      input,
      'reelId',
      {
        enumerable: true,
        get: getter,
      },
    );

    await expect(
      queryEvidenceTelemetry(input),
    ).rejects.toMatchObject({
      code: 'INVALID_REEL_ID',
    });

    expect(getter)
      .not.toHaveBeenCalled();

    expect(fetchMock)
      .not.toHaveBeenCalled();
  });

  it('preserves the error for an unknown reel', async () => {
    await expect(
      queryEvidenceTelemetry({
        reelId: 'reel-999',
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'EVIDENCE_NOT_FOUND',
    });
  });

  it('preserves network failure information', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Network failure'),
    );

    await expect(
      queryEvidenceTelemetry({
        reelId: 'reel-001',
      }),
    ).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('enforces the shared backend rate-limit policy', async () => {
    const fixedTime = 1_800_000_000_000;

    app = createApp({
      repository,
      now: () => fixedTime,
    });

    for (
      let index = 0;
      index < 99;
      index += 1
    ) {
      await request(app)
        .get(TIMELINE_PATH)
        .expect(200);
    }

    const result =
      await queryEvidenceTelemetry({
        reelId: 'reel-001',
      });

    expect(result.fpsStabilityPercent)
      .toBe(75);

    await expect(
      queryEvidenceTelemetry({
        reelId: 'reel-001',
      }),
    ).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfterSeconds: 60,
    });
  }, 15_000);

  it('forwards an abort signal to the API client', async () => {
    const controller =
      new AbortController();

    await queryEvidenceTelemetry(
      {
        reelId: 'reel-001',
      },
      {
        signal: controller.signal,
      },
    );

    expect(fetchMock)
      .toHaveBeenCalledWith(
        TELEMETRY_PATH,
        expect.objectContaining({
          signal: controller.signal,
        }),
      );
  });

  it('preserves aborted request errors', async () => {
    fetchMock.mockRejectedValueOnce(
      new DOMException(
        'Request aborted',
        'AbortError',
      ),
    );

    await expect(
      queryEvidenceTelemetry({
        reelId: 'reel-001',
      }),
    ).rejects.toMatchObject({
      name: 'AbortError',
    });
  });

  it.each([
    {
      name: 'mismatched reel identifier',

      change(payload) {
        payload.reelId = 'reel-002';
      },
    },
    {
      name: 'invalid telemetry values',

      change(payload) {
        payload.telemetry
          .desyncMilliseconds = -10;
      },
    },
    {
      name: 'inconsistent FPS stability',

      change(payload) {
        payload.fpsStabilityPercent = 99;
      },
    },
    {
      name: 'incorrect stability tolerance',

      change(payload) {
        payload
          .fpsStabilityToleranceMilliseconds = 10;
      },
    },
    {
      name: 'incorrect measurement units',

      change(payload) {
        payload.units
          .desyncMilliseconds = 'seconds';
      },
    },
    {
      name: 'invalid provenance',

      change(payload) {
        payload.provenance.kind = 'unknown';
      },
    },
    {
      name: 'missing limitations',

      change(payload) {
        payload.limitations = [];
      },
    },
  ])('rejects responses containing $name', async ({
    change,
  }) => {
    const response =
      await request(app)
        .get(TELEMETRY_PATH);

    const payload = response.body;

    change(payload);

    fetchMock.mockResolvedValueOnce(
      jsonResponse(payload),
    );

    await expect(
      queryEvidenceTelemetry({
        reelId: 'reel-001',
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('does not modify stored evidence during execution', async () => {
    const before =
      repository.listEvidence();

    await queryEvidenceTelemetry({
      reelId: 'reel-001',
    });

    await queryEvidenceTelemetry({
      reelId: 'reel-002',
    });

    await queryEvidenceTelemetry({
      reelId: 'reel-003',
    });

    expect(
      repository.listEvidence(),
    ).toEqual(before);

    expect(
      fetchMock.mock.calls.every(
        ([, options]) =>
          options.method === 'GET',
      ),
    ).toBe(true);
  });
});