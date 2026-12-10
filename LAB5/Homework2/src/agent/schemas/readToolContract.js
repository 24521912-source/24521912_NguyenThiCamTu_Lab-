import {
  isValidReelId,
  validateProvenance,
} from '../../domain/evidence.js';

import {
  EvidenceApiError,
} from '../../services/evidenceApi.js';

export const REEL_INPUT_SCHEMA = Object.freeze({
  type: 'object',

  properties: Object.freeze({
    reelId: Object.freeze({
      type: 'string',

      description:
        'The stable identifier of an evidence record.',

      minLength: 1,
      maxLength: 64,

      pattern:
        '^[a-z0-9]+(?:-[a-z0-9]+)*(?![\\s\\S])',
    }),
  }),

  required: Object.freeze([
    'reelId',
  ]),

  additionalProperties: false,
});

export function validateReelInput(input) {
  if (
    input === null ||
    typeof input !== 'object' ||
    Array.isArray(input)
  ) {
    throw new EvidenceApiError(
      'Tool input must be an object.',
      {
        code: 'INVALID_TOOL_INPUT',
      },
    );
  }

  const prototype =
    Object.getPrototypeOf(input);

  if (
    prototype !== Object.prototype &&
    prototype !== null
  ) {
    throw new EvidenceApiError(
      'Tool input must be a plain object.',
      {
        code: 'INVALID_TOOL_INPUT',
      },
    );
  }

  const keys = Reflect.ownKeys(input);

  if (
    keys.length !== 1 ||
    !Object.hasOwn(input, 'reelId')
  ) {
    throw new EvidenceApiError(
      'Tool input must contain only reelId.',
      {
        code: 'INVALID_TOOL_INPUT',
      },
    );
  }

  const descriptor =
    Object.getOwnPropertyDescriptor(
      input,
      'reelId',
    );

  if (
    !descriptor ||
    !Object.hasOwn(descriptor, 'value') ||
    !isValidReelId(descriptor.value) ||
    /\s/.test(descriptor.value)
  ) {
    throw new EvidenceApiError(
      'The reel ID is invalid.',
      {
        code: 'INVALID_REEL_ID',
      },
    );
  }

  return {
    reelId: descriptor.value,
  };
}

export function invalidReadResponse(message) {
  return new EvidenceApiError(
    message,
    {
      code: 'INVALID_RESPONSE',
    },
  );
}

export function validateReadEnvelope(
  payload,
  reelId,
) {
  if (
    payload === null ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    payload.reelId !== reelId
  ) {
    throw invalidReadResponse(
      'The evidence response does not match the requested reel.',
    );
  }

  try {
    validateProvenance(
      payload.provenance,
    );
  } catch {
    throw invalidReadResponse(
      'The evidence response contains invalid provenance.',
    );
  }

  if (
    !Array.isArray(payload.limitations) ||
    payload.limitations.length === 0 ||
    !payload.limitations.every(
      (item) =>
        typeof item === 'string' &&
        item.trim().length > 0,
    )
  ) {
    throw invalidReadResponse(
      'The evidence response contains invalid limitations.',
    );
  }

  return payload;
}