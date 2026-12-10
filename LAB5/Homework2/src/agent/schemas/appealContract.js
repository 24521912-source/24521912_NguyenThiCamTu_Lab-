import {
  isValidReelId,
} from '../../domain/evidence.js';

import {
  REEL_INPUT_SCHEMA,
} from './readToolContract.js';

export class AppealError extends Error {
  constructor(code, message) {
    super(message);

    this.name = 'AppealError';
    this.code = code;
  }
}

export const APPEAL_INPUT_SCHEMA = {
  type: 'object',

  properties: {
    reelId:
      REEL_INPUT_SCHEMA.properties.reelId,

    verifiedData: {
      type: 'object',

      properties: {
        includeTelemetry: {
          type: 'boolean',
        },

        timelineEventIds: {
          type: 'array',

          maxItems: 20,
          uniqueItems: true,

          items:
            REEL_INPUT_SCHEMA.properties.reelId,
        },
      },

      required: [
        'includeTelemetry',
        'timelineEventIds',
      ],

      additionalProperties: false,

      anyOf: [
        {
          properties: {
            includeTelemetry: {
              const: true,
            },
          },
        },
        {
          properties: {
            timelineEventIds: {
              minItems: 1,
            },
          },
        },
      ],
    },
  },

  required: [
    'reelId',
    'verifiedData',
  ],

  additionalProperties: false,
};

function invalidInput(message) {
  return new AppealError(
    'INVALID_TOOL_INPUT',
    message,
  );
}

function readStrictObject(
  value,
  expectedKeys,
) {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    throw invalidInput(
      'Expected a plain object.',
    );
  }

  const prototype =
    Object.getPrototypeOf(value);

  if (
    prototype !== Object.prototype &&
    prototype !== null
  ) {
    throw invalidInput(
      'Expected a plain object.',
    );
  }

  const keys = Reflect.ownKeys(value);

  if (keys.length !== expectedKeys.length) {
    throw invalidInput(
      'Missing or unexpected input fields.',
    );
  }

  const result = {};

  for (const key of expectedKeys) {
    const descriptor =
      Object.getOwnPropertyDescriptor(
        value,
        key,
      );

    if (
      !descriptor ||
      !Object.hasOwn(
        descriptor,
        'value',
      )
    ) {
      throw invalidInput(
        'Invalid input field.',
      );
    }

    result[key] = descriptor.value;
  }

  return result;
}

function validateIdentifier(value) {
  return (
    isValidReelId(value) &&
    !/\s/.test(value)
  );
}

function readEventIds(value) {
  if (
    !Array.isArray(value) ||
    value.length > 20 ||
    Reflect.ownKeys(value).length !==
      value.length + 1
  ) {
    throw invalidInput(
      'Expected an array of at most 20 event IDs.',
    );
  }

  const ids = [];

  for (
    let index = 0;
    index < value.length;
    index += 1
  ) {
    const descriptor =
      Object.getOwnPropertyDescriptor(
        value,
        String(index),
      );

    if (
      !descriptor ||
      !Object.hasOwn(
        descriptor,
        'value',
      ) ||
      !validateIdentifier(
        descriptor.value,
      )
    ) {
      throw invalidInput(
        'Invalid timeline event ID.',
      );
    }

    ids.push(descriptor.value);
  }

  if (
    new Set(ids).size !== ids.length
  ) {
    throw invalidInput(
      'Duplicate timeline event IDs.',
    );
  }

  return ids.sort();
}

export function validateAppealInput(input) {
  const {
    reelId,
    verifiedData,
  } = readStrictObject(
    input,
    ['reelId', 'verifiedData'],
  );

  if (!validateIdentifier(reelId)) {
    throw invalidInput(
      'The reel ID is invalid.',
    );
  }

  const {
    includeTelemetry,
    timelineEventIds,
  } = readStrictObject(
    verifiedData,
    [
      'includeTelemetry',
      'timelineEventIds',
    ],
  );

  if (
    typeof includeTelemetry !== 'boolean'
  ) {
    throw invalidInput(
      'includeTelemetry must be a boolean.',
    );
  }

  const ids =
    readEventIds(timelineEventIds);

  if (
    !includeTelemetry &&
    ids.length === 0
  ) {
    throw invalidInput(
      'At least one evidence reference is required.',
    );
  }

  return {
    reelId,

    verifiedData: {
      includeTelemetry,
      timelineEventIds: ids,
    },
  };
}