import {
  isValidReelId,
} from '../domain/evidence.js';

import {
  validateAppealInput,
} from './schemas/appealContract.js';

import {
  createToolDescriptors,
} from './webmcpRegistry.js';

export const COPILOT_COMMANDS = Object.freeze([
  'help',
  'telemetry reel-001',
  'timeline reel-001',
  'show telemetry for reel-001',
  'compare timeline for reel-001',
  'appeal reel-001 telemetry',
  'appeal reel-001 timeline event-001',
  'appeal reel-001 telemetry timeline event-001',
]);

function invalidCommand() {
  return Object.assign(
    new Error(
      'Unsupported or invalid command. Enter help to see available commands.',
    ),
    {
      code: 'INVALID_COMMAND',
    },
  );
}

function validIdentifier(value) {
  return (
    isValidReelId(value) &&
    !/\s/.test(value)
  );
}

export function parseCopilotCommand(message) {
  if (
    typeof message !== 'string' ||
    message.length > 1500 ||
    /[\r\n]/.test(message)
  ) {
    throw invalidCommand();
  }

  let tokens =
    message.trim().split(/[ \t]+/);

  if (
    tokens.length === 1 &&
    tokens[0] === 'help'
  ) {
    return {
      kind: 'help',
    };
  }

  if (
    tokens.length === 4 &&
    tokens[0] === 'show' &&
    tokens[1] === 'telemetry' &&
    tokens[2] === 'for'
  ) {
    tokens = [
      'telemetry',
      tokens[3],
    ];
  }

  if (
    tokens.length === 4 &&
    tokens[0] === 'compare' &&
    tokens[1] === 'timeline' &&
    tokens[2] === 'for'
  ) {
    tokens = [
      'timeline',
      tokens[3],
    ];
  }

  const [
    command,
    reelId,
    ...options
  ] = tokens;

  if (!validIdentifier(reelId)) {
    throw invalidCommand();
  }

  if (
    command === 'telemetry' &&
    options.length === 0
  ) {
    return {
      kind: 'tool',

      toolName:
        'queryEvidenceTelemetry',

      input: { reelId },
    };
  }

  if (
    command === 'timeline' &&
    options.length === 0
  ) {
    return {
      kind: 'tool',

      toolName:
        'compareBanTimeline',

      input: { reelId },
    };
  }

  if (command !== 'appeal') {
    throw invalidCommand();
  }

  let includeTelemetry = false;

  let timelineEventIds = [];

  if (options[0] === 'telemetry') {
    includeTelemetry = true;
    options.shift();
  }

  if (
    options.length === 2 &&
    options[0] === 'timeline'
  ) {
    timelineEventIds =
      options[1].split(',');

    options.splice(0, 2);
  }

  if (options.length !== 0) {
    throw invalidCommand();
  }

  let input;

  try {
    input = validateAppealInput({
      reelId,

      verifiedData: {
        includeTelemetry,
        timelineEventIds,
      },
    });
  } catch {
    throw invalidCommand();
  }

  return {
    kind: 'tool',

    toolName:
      'draftCommunityAppeal',

    input,
  };
}

export async function executeCopilotCommand(
  message,
  workflow,
  { signal } = {},
) {
  let toolName = null;

  const executionSignal =
    signal ??
    new AbortController().signal;

  try {
    executionSignal.throwIfAborted();

    const command =
      parseCopilotCommand(message);

    if (command.kind === 'help') {
      return {
        ok: true,

        toolName: null,

        data: {
          message:
            'Supported local demonstration commands.',

          commands:
            [...COPILOT_COMMANDS],

          note:
            'Appeal drafts require explicit human approval.',
        },
      };
    }

    toolName = command.toolName;

    const descriptors =
      createToolDescriptors(
        workflow,
        executionSignal,
      );

    const descriptor =
      descriptors.find(
        (item) =>
          item.name === toolName,
      );

    if (!descriptor) {
      throw new Error(
        'Unknown local tool.',
      );
    }

    // Local demo adapter only.
    // The callback still invokes the
    // workflow's real confirmation dialog.
    // This adapter never grants approval.
    const localClient = {
      async requestUserInteraction(
        callback,
      ) {
        executionSignal
          .throwIfAborted();

        const result =
          await callback();

        executionSignal
          .throwIfAborted();

        return result;
      },
    };

    const result =
      await descriptor.execute(
        command.input,
        localClient,
      );

    return {
      ...result,
      toolName,
    };
  } catch (error) {
    if (
      executionSignal.aborted ||
      error?.name === 'AbortError'
    ) {
      return {
        ok: false,
        toolName,

        error: {
          code: 'REQUEST_CANCELLED',
          message:
            'The copilot request was cancelled.',
        },
      };
    }

    if (
      error?.code ===
      'INVALID_COMMAND'
    ) {
      return {
        ok: false,
        toolName,

        error: {
          code: error.code,
          message: error.message,
        },
      };
    }

    return {
      ok: false,
      toolName,

      error: {
        code: 'COPILOT_EXECUTION_FAILED',
        message:
          'Unable to execute the copilot request.',
      },
    };
  }
}