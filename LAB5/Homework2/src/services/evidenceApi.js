import {
  isValidReelId,
} from '../domain/evidence.js';

const API_BASE = '/api/v2/reels';

export class EvidenceApiError extends Error {
  constructor(
    message,
    {
      status = 0,
      code = 'REQUEST_FAILED',
      retryAfterSeconds = null,
    } = {},
  ) {
    super(message);

    this.name = 'EvidenceApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function requestJson(path, signal) {
  let response;

  try {
    response = await fetch(path, {
      method: 'GET',
      signal,
      cache: 'no-store',

      headers: {
        Accept: 'application/json',
      },
    });
  } catch (error) {
    if (
      signal?.aborted ||
      error.name === 'AbortError'
    ) {
      throw error;
    }

    throw new EvidenceApiError(
      'Unable to connect to the evidence service.',
      {
        code: 'NETWORK_ERROR',
      },
    );
  }

  let payload;

  try {
    payload = await response.json();
  } catch (error) {
    if (
      signal?.aborted ||
      error.name === 'AbortError'
    ) {
      throw error;
    }

    throw new EvidenceApiError(
      'The evidence service returned an invalid response.',
      {
        status: response.status,
        code: 'INVALID_RESPONSE',
      },
    );
  }

  if (!response.ok) {
    throw new EvidenceApiError(
      typeof payload?.error?.message === 'string'
        ? payload.error.message
        : 'The evidence request failed.',
      {
        status: response.status,

        code:
          payload?.error?.code ??
          'REQUEST_FAILED',

        retryAfterSeconds:
          payload?.error?.retryAfterSeconds ??
          null,
      },
    );
  }

  if (
    payload === null ||
    typeof payload !== 'object' ||
    Array.isArray(payload)
  ) {
    throw new EvidenceApiError(
      'The evidence service returned an invalid response.',
      {
        status: response.status,
        code: 'INVALID_RESPONSE',
      },
    );
  }

  return payload;
}

function createReelPath(reelId, resource) {
  if (
    !isValidReelId(reelId) ||
    /\s/.test(reelId)
  ) {
    throw new EvidenceApiError(
      'The reel ID is invalid.',
      {
        code: 'INVALID_REEL_ID',
      },
    );
  }

  return `${API_BASE}/${encodeURIComponent(reelId)}/${resource}`;
}

export async function fetchEvidencePage({
  page = 1,
  limit = 10,
  signal,
} = {}) {
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1_000_000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 50
  ) {
    throw new EvidenceApiError(
      'Invalid pagination parameters.',
      {
        code: 'INVALID_PAGINATION',
      },
    );
  }

  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  const payload = await requestJson(
    `${API_BASE}?${query}`,
    signal,
  );

  if (
    !Array.isArray(payload.items) ||
    !payload.pagination ||
    typeof payload.pagination !== 'object'
  ) {
    throw new EvidenceApiError(
      'Invalid evidence listing response.',
      {
        code: 'INVALID_RESPONSE',
      },
    );
  }

  return payload;
}

export async function fetchTelemetry(
  reelId,
  { signal } = {},
) {
  const payload = await requestJson(
    createReelPath(reelId, 'telemetry'),
    signal,
  );

  if (
    payload.reelId !== reelId ||
    !Object.hasOwn(payload, 'telemetry') ||
    !Object.hasOwn(
      payload,
      'fpsStabilityPercent',
    )
  ) {
    throw new EvidenceApiError(
      'Invalid telemetry response.',
      {
        code: 'INVALID_RESPONSE',
      },
    );
  }

  return payload;
}

export async function fetchTimeline(
  reelId,
  { signal } = {},
) {
  const payload = await requestJson(
    createReelPath(reelId, 'timeline'),
    signal,
  );

  if (
    payload.reelId !== reelId ||
    !Array.isArray(payload.timeline?.banLog) ||
    !Array.isArray(payload.timeline?.handcam)
  ) {
    throw new EvidenceApiError(
      'Invalid timeline response.',
      {
        code: 'INVALID_RESPONSE',
      },
    );
  }

  return payload;
}