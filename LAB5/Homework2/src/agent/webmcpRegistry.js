import {
  queryEvidenceTelemetry,
  queryEvidenceTelemetryDefinition,
} from './tools/queryEvidenceTelemetry.js';

import {
  compareBanTimeline,
  compareBanTimelineDefinition,
} from './tools/compareBanTimeline.js';

import {
  createDraftCommunityAppeal,
  draftCommunityAppealDefinition,
} from './tools/draftCommunityAppeal.js';

export const WEBMCP_TOOL_NAMES = Object.freeze([
  'queryEvidenceTelemetry',
  'compareBanTimeline',
  'draftCommunityAppeal',
]);

const registrationQueues = new WeakMap();

export function detectWebMcp({
  documentRef = globalThis.document,
  navigatorRef = globalThis.navigator,
} = {}) {
  const documentContext =
    documentRef?.modelContext;

  const navigatorContext =
    navigatorRef?.modelContext;

  if (
    typeof documentContext?.registerTool ===
    'function'
  ) {
    return {
      context: documentContext,
      mode: 'document-signal',
      legacyCleanup: false,
    };
  }

  if (
    typeof navigatorContext?.registerTool ===
    'function'
  ) {
    const legacyCleanup =
      typeof navigatorContext.unregisterTool ===
      'function';

    return {
      context: navigatorContext,

      mode: legacyCleanup
        ? 'navigator-legacy'
        : 'navigator-signal',

      legacyCleanup,
    };
  }

  return null;
}

function enqueue(context, operation) {
  const previous =
    registrationQueues.get(context) ??
    Promise.resolve();

  const current =
    previous.then(operation);

  registrationQueues.set(
    context,
    current.catch(() => {}),
  );

  return current;
}

function combineSignals(
  lifetimeSignal,
  executionSignal,
) {
  if (!executionSignal) {
    return lifetimeSignal;
  }

  return AbortSignal.any([
    lifetimeSignal,
    executionSignal,
  ]);
}

function errorResult(error, signal) {
  if (
    signal?.aborted ||
    error?.name === 'AbortError' ||
    error?.code === 'REQUEST_CANCELLED'
  ) {
    return {
      ok: false,

      error: {
        code: 'REQUEST_CANCELLED',
        message:
          'The tool execution was cancelled.',
      },
    };
  }

  if (typeof error?.code === 'string') {
    return {
      ok: false,

      error: {
        code: error.code,

        message:
          typeof error.message === 'string'
            ? error.message
            : 'The tool execution failed.',

        status:
          typeof error.status === 'number'
            ? error.status
            : null,

        retryAfterSeconds:
          error.retryAfterSeconds ?? null,
      },
    };
  }

  return {
    ok: false,

    error: {
      code: 'TOOL_EXECUTION_FAILED',
      message:
        'An unexpected tool execution error occurred.',
    },
  };
}

export function createToolDescriptors(
  workflow,
  lifetimeSignal,
) {
  const draftCommunityAppeal =
    createDraftCommunityAppeal(workflow);

  const bindings = [
    {
      definition:
        queryEvidenceTelemetryDefinition,

      handler:
        queryEvidenceTelemetry,
    },
    {
      definition:
        compareBanTimelineDefinition,

      handler:
        compareBanTimeline,
    },
    {
      definition:
        draftCommunityAppealDefinition,

      handler:
        draftCommunityAppeal,
    },
  ];

  return bindings.map(
    ({ definition, handler }) => ({
      name: definition.name,

      description:
        definition.description,

      inputSchema:
        structuredClone(
          definition.inputSchema,
        ),

      annotations: {
        readOnlyHint:
          definition.readOnlyHint,

        untrustedContentHint: true,
      },

      async execute(input, runtimeOptions) {
        let signal = lifetimeSignal;

        try {
          signal = combineSignals(
            lifetimeSignal,
            runtimeOptions?.signal,
          );

          signal.throwIfAborted();

          // Only use a client supplied by
          // the runtime, never tool input.
          const client =
            typeof runtimeOptions
              ?.requestUserInteraction ===
              'function'
              ? runtimeOptions
              : undefined;

          const data = await handler(
            input,
            {
              signal,
              client,
            },
          );

          if (definition.readOnlyHint) {
            signal.throwIfAborted();
          }

          return {
            ok: true,
            data,
          };
        } catch (error) {
          return errorResult(
            error,
            signal,
          );
        }
      },
    }),
  );
}

export function registerWebMcpTools(
  workflow,
  runtime,
) {
  let target;

  try {
    target = detectWebMcp(runtime);
  } catch {
    return {
      ready: Promise.resolve({
        status: 'error',
        mode: null,
        toolNames: [],
      }),

      dispose: async () => {},
    };
  }

  if (!target) {
    return {
      ready: Promise.resolve({
        status: 'unsupported',
        mode: null,
        toolNames: [],
      }),

      dispose: async () => {},
    };
  }

  const {
    context,
    mode,
    legacyCleanup,
  } = target;

  const controller =
    new AbortController();

  const registeredNames = [];

  const descriptors =
    createToolDescriptors(
      workflow,
      controller.signal,
    );

  let disposal = null;

  async function removeOwnedTools() {
    controller.abort();

    if (!legacyCleanup) {
      return;
    }

    let cleanupError = null;

    while (registeredNames.length > 0) {
      const name =
        registeredNames.pop();

      try {
        await context.unregisterTool(
          name,
        );
      } catch (error) {
        cleanupError = error;
      }
    }

    if (cleanupError) {
      throw cleanupError;
    }
  }

  const ready = enqueue(
    context,
    async () => {
      try {
        for (const descriptor of descriptors) {
          controller.signal
            .throwIfAborted();

          if (legacyCleanup) {
            await context.registerTool(
              descriptor,
            );
          } else {
            await context.registerTool(
              descriptor,
              {
                signal: controller.signal,
              },
            );
          }

          registeredNames.push(
            descriptor.name,
          );

          controller.signal
            .throwIfAborted();
        }

        return {
          status: 'registered',
          mode,

          toolNames: [
            ...registeredNames,
          ],
        };
      } catch {
        const cancelled =
          controller.signal.aborted;

        try {
          await removeOwnedTools();
        } catch {
          return {
            status: 'error',
            mode,
            toolNames: [],
          };
        }

        return {
          status: cancelled
            ? 'disposed'
            : 'error',

          mode,
          toolNames: [],
        };
      }
    },
  );

  function dispose() {
    controller.abort();

    if (!disposal) {
      disposal = enqueue(
        context,
        removeOwnedTools,
      );
    }

    return disposal;
  }

  return {
    ready,
    dispose,
  };
}