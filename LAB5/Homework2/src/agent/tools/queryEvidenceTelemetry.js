import {
  calculateFpsStabilityPercent,
  FPS_STABILITY_TOLERANCE_MS,
  validateTelemetry,
} from '../../domain/evidence.js';

import {
  fetchTelemetry,
} from '../../services/evidenceApi.js';

import {
  REEL_INPUT_SCHEMA,
  validateReelInput,
  validateReadEnvelope,
  invalidReadResponse,
} from '../schemas/readToolContract.js';

const EXPECTED_UNITS = Object.freeze({
  targetFps: 'fps',
  frameDeltaMilliseconds: 'ms',
  verticalRecoilAngleDegrees: 'degrees',
  desyncMilliseconds: 'ms',
  fpsStabilityPercent: '%',
});

export const queryEvidenceTelemetryDefinition =
  Object.freeze({
    name: 'queryEvidenceTelemetry',

    description:
      'Retrieve evidence telemetry, including FPS stability, vertical recoil angle, frame delta samples, and desynchronization measurements. Returns measurement units, data provenance, and limitations without modifying application state.',

    inputSchema: REEL_INPUT_SCHEMA,

    readOnlyHint: true,
  });

function validateTelemetryResponse(
  payload,
  reelId,
) {
  validateReadEnvelope(
    payload,
    reelId,
  );

  try {
    validateTelemetry(
      payload.telemetry,
    );
  } catch {
    throw invalidReadResponse(
      'The evidence response contains invalid telemetry.',
    );
  }

  const expectedStability =
    calculateFpsStabilityPercent(
      payload.telemetry,
    );

  if (
    payload.fpsStabilityPercent !==
    expectedStability
  ) {
    throw invalidReadResponse(
      'The reported FPS stability does not match the frame delta samples.',
    );
  }

  if (
    payload.fpsStabilityToleranceMilliseconds !==
    FPS_STABILITY_TOLERANCE_MS
  ) {
    throw invalidReadResponse(
      'The FPS stability tolerance is inconsistent.',
    );
  }

  const units = payload.units;

  if (
    units === null ||
    typeof units !== 'object' ||
    Array.isArray(units) ||
    Object.keys(units).length !==
      Object.keys(EXPECTED_UNITS).length ||
    !Object.entries(EXPECTED_UNITS).every(
      ([key, value]) =>
        Object.hasOwn(units, key) &&
        units[key] === value,
    )
  ) {
    throw invalidReadResponse(
      'The evidence response contains invalid measurement units.',
    );
  }

  return payload;
}

export async function queryEvidenceTelemetry(
  input,
  { signal } = {},
) {
  const { reelId } =
    validateReelInput(input);

  const payload =
    await fetchTelemetry(
      reelId,
      { signal },
    );

  const result =
    validateTelemetryResponse(
      payload,
      reelId,
    );

  return {
    reelId: result.reelId,

    provenance: result.provenance,

    telemetry: result.telemetry,

    fpsStabilityPercent:
      result.fpsStabilityPercent,

    fpsStabilityToleranceMilliseconds:
      result.fpsStabilityToleranceMilliseconds,

    units: result.units,

    limitations: result.limitations,
  };
}