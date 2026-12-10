import { Router } from 'express';

import {
  isValidReelId,
  calculateFpsStabilityPercent,
  FPS_STABILITY_TOLERANCE_MS,
} from '../../src/domain/evidence.js';

import {
  evidenceRepository,
} from '../services/evidenceRepository.js';

import {
  createReadRateLimiter,
} from '../middleware/readRateLimiter.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_PAGE = 1_000_000;
const MAX_LIMIT = 50;

const TELEMETRY_UNITS = Object.freeze({
  targetFps: 'fps',
  frameDeltaMilliseconds: 'ms',
  verticalRecoilAngleDegrees: 'degrees',
  desyncMilliseconds: 'ms',
  fpsStabilityPercent: '%',
});

function sendError(
  response,
  status,
  code,
  message,
) {
  return response.status(status).json({
    error: {
      code,
      message,
    },
  });
}

function parsePositiveInteger(
  value,
  defaultValue,
  maximum,
) {
  if (value === undefined) {
    return defaultValue;
  }

  if (
    typeof value !== 'string' ||
    !/^[1-9][0-9]*$/.test(value)
  ) {
    return null;
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1 ||
    parsed > maximum ||
    String(parsed) !== value
  ) {
    return null;
  }

  return parsed;
}

function createEvidenceSummary(record) {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    provenance: record.provenance,

    telemetryAvailable:
      record.telemetry !== null,

    timelineSummary: {
      banLogCount:
        record.timeline.banLog.length,

      handcamCount:
        record.timeline.handcam.length,
    },
  };
}

function resolveEvidence(
  reelId,
  repository,
  response,
) {
  if (
    !isValidReelId(reelId) ||
    /\s/.test(reelId)
  ) {
    sendError(
      response,
      400,
      'INVALID_REEL_ID',
      'The reel ID is invalid.',
    );

    return null;
  }

  const record =
    repository.getEvidenceById(reelId);

  if (!record) {
    sendError(
      response,
      404,
      'EVIDENCE_NOT_FOUND',
      'The requested evidence does not exist.',
    );

    return null;
  }

  return record;
}

export function createEvidenceRouter({
  repository = evidenceRepository,
  now = Date.now,
} = {}) {
  const router = Router();

  const readRateLimiter =
    createReadRateLimiter({ now });

  router.use((_request, response, next) => {
    response.setHeader(
      'Cache-Control',
      'no-store',
    );

    next();
  });

  router.get('/', (request, response) => {
    const allowedQueryKeys = [
      'page',
      'limit',
    ];

    const hasUnexpectedQuery =
      Object.keys(request.query).some(
        (key) => !allowedQueryKeys.includes(key),
      );

    if (hasUnexpectedQuery) {
      return sendError(
        response,
        400,
        'INVALID_PAGINATION',
        'Only page and limit query parameters are supported.',
      );
    }

    const page = parsePositiveInteger(
      request.query.page,
      DEFAULT_PAGE,
      MAX_PAGE,
    );

    const limit = parsePositiveInteger(
      request.query.limit,
      DEFAULT_LIMIT,
      MAX_LIMIT,
    );

    if (page === null || limit === null) {
      return sendError(
        response,
        400,
        'INVALID_PAGINATION',
        'Page must be between 1 and 1000000. Limit must be between 1 and 50.',
      );
    }

    const records =
      repository.listEvidence();

    const total = records.length;

    const start = (page - 1) * limit;

    const items = records
      .slice(start, start + limit)
      .map(createEvidenceSummary);

    return response.status(200).json({
      items,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: start + limit < total,
        hasPrevious: page > 1 && total > 0,
      },
    });
  });

  router.get(
    '/:id/telemetry',

    readRateLimiter,

    (request, response) => {
      const record = resolveEvidence(
        request.params.id,
        repository,
        response,
      );

      if (!record) {
        return;
      }

      const telemetry = record.telemetry;

      return response.status(200).json({
        reelId: record.id,
        provenance: record.provenance,
        telemetry,

        fpsStabilityPercent:
          calculateFpsStabilityPercent(
            telemetry,
          ),

        fpsStabilityToleranceMilliseconds:
          FPS_STABILITY_TOLERANCE_MS,

        units: TELEMETRY_UNITS,

        limitations: [
          'FPS stability is calculated using the project-defined frame interval tolerance.',
          'Missing measurements are returned as null.',
          record.provenance.kind === 'synthetic'
            ? 'Synthetic demonstration data is not a verified real-world measurement.'
            : 'External provenance alone does not establish authenticity.',
        ],
      });
    },
  );

  router.get(
    '/:id/timeline',

    readRateLimiter,

    (request, response) => {
      const record = resolveEvidence(
        request.params.id,
        repository,
        response,
      );

      if (!record) {
        return;
      }

      return response.status(200).json({
        reelId: record.id,

        provenance: record.provenance,

        timeline: record.timeline,

        limitations: [
          'Timeline records are source observations and do not establish guilt or innocence.',
          record.provenance.kind === 'synthetic'
            ? 'These timeline records are synthetic and are not official ban logs.'
            : 'External provenance alone does not establish authenticity.',
        ],
      });
    },
  );

  return router;
}