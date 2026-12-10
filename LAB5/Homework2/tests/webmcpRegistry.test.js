import {
  afterEach,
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
  createAppealWorkflow,
} from '../src/state/appealWorkflow.js';

import {
  detectWebMcp,
  registerWebMcpTools,
  WEBMCP_TOOL_NAMES,
} from '../src/agent/webmcpRegistry.js';

function createMockContext({
  legacy = false,
  failOn = null,
} = {}) {
  const tools = new Map();

  const context = {
    registerTool: vi.fn(
      async (descriptor, options) => {
        if (
          descriptor.name === failOn
        ) {
          throw new Error(
            'Registration failed.',
          );
        }

        options?.signal
          ?.throwIfAborted();

        if (
          tools.has(descriptor.name)
        ) {
          throw new Error(
            'Duplicate registration.',
          );
        }

        tools.set(
          descriptor.name,
          descriptor,
        );

        options?.signal
          ?.addEventListener(
            'abort',
            () => {
              if (
                tools.get(descriptor.name) ===
                descriptor
              ) {
                tools.delete(
                  descriptor.name,
                );
              }
            },
            { once: true },
          );
      },
    ),
  };

  if (legacy) {
    context.unregisterTool = vi.fn(
      async (name) => {
        tools.delete(name);
      },
    );
  }

  return {
    context,
    tools,
  };
}

function modernRuntime(context) {
  return {
    documentRef: {
      modelContext: context,
    },

    navigatorRef: {},
  };
}

function legacyRuntime(context) {
  return {
    documentRef: {},

    navigatorRef: {
      modelContext: context,
    },
  };
}

function createWorkflow() {
  return createAppealWorkflow({
    confirmDraft:
      vi.fn().mockResolvedValue(false),
  });
}

function appealInput() {
  return {
    reelId: 'reel-001',

    verifiedData: {
      includeTelemetry: true,
      timelineEventIds: [
        'event-001',
      ],
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('WebMCP registry', () => {
  it('prefers the document model context', () => {
    const modern =
      createMockContext();

    const legacy =
      createMockContext({
        legacy: true,
      });

    const result = detectWebMcp({
      documentRef: {
        modelContext: modern.context,
      },

      navigatorRef: {
        modelContext: legacy.context,
      },
    });

    expect(result.context)
      .toBe(modern.context);

    expect(result.mode)
      .toBe('document-signal');
  });

  it('detects a legacy navigator context', () => {
    const { context } =
      createMockContext({
        legacy: true,
      });

    expect(
      detectWebMcp(
        legacyRuntime(context),
      ),
    ).toMatchObject({
      context,

      mode: 'navigator-legacy',

      legacyCleanup: true,
    });
  });

  it('detects navigator contexts using signal cleanup', () => {
    const { context } =
      createMockContext();

    expect(
      detectWebMcp(
        legacyRuntime(context),
      ),
    ).toMatchObject({
      context,

      mode: 'navigator-signal',

      legacyCleanup: false,
    });
  });

  it('provides a fallback when WebMCP is unavailable', async () => {
    const session =
      registerWebMcpTools(
        createWorkflow(),
        {
          documentRef: {},
          navigatorRef: {},
        },
      );

    await expect(session.ready)
      .resolves.toEqual({
        status: 'unsupported',
        mode: null,
        toolNames: [],
      });

    await session.dispose();
  });

  it('registers exactly three tools with correct annotations', async () => {
    const {
      context,
      tools,
    } = createMockContext();

    const session =
      registerWebMcpTools(
        createWorkflow(),
        modernRuntime(context),
      );

    try {
      await expect(session.ready)
        .resolves.toMatchObject({
          status: 'registered',

          toolNames:
            WEBMCP_TOOL_NAMES,
        });

      expect(tools.size)
        .toBe(3);

      expect(
        [...tools.keys()],
      ).toEqual(
        WEBMCP_TOOL_NAMES,
      );

      expect(
        tools.get(
          'queryEvidenceTelemetry',
        ).annotations.readOnlyHint,
      ).toBe(true);

      expect(
        tools.get(
          'compareBanTimeline',
        ).annotations.readOnlyHint,
      ).toBe(true);

      expect(
        tools.get(
          'draftCommunityAppeal',
        ).annotations.readOnlyHint,
      ).toBe(false);

      for (const descriptor of tools.values()) {
        expect(
          descriptor.inputSchema
            .additionalProperties,
        ).toBe(false);

        expect(
          descriptor.annotations
            .untrustedContentHint,
        ).toBe(true);

        expect(
          typeof descriptor.execute,
        ).toBe('function');
      }
    } finally {
      await session.dispose();
    }
  });

  it('unregisters owned tools without removing unrelated tools', async () => {
    const {
      context,
      tools,
    } = createMockContext();

    tools.set(
      'unrelatedTool',
      { name: 'unrelatedTool' },
    );

    const session =
      registerWebMcpTools(
        createWorkflow(),
        modernRuntime(context),
      );

    await session.ready;

    expect(tools.size)
      .toBe(4);

    await session.dispose();

    expect(
      [...tools.keys()],
    ).toEqual([
      'unrelatedTool',
    ]);

    await session.dispose();

    expect(tools.size)
      .toBe(1);
  });

  it('rolls back partial registration after a failure', async () => {
    const {
      context,
      tools,
    } = createMockContext({
      failOn: 'compareBanTimeline',
    });

    const session =
      registerWebMcpTools(
        createWorkflow(),
        modernRuntime(context),
      );

    await expect(session.ready)
      .resolves.toMatchObject({
        status: 'error',
        toolNames: [],
      });

    expect(tools.size)
      .toBe(0);

    await session.dispose();
  });

  it('cleans up tools through legacy unregisterTool', async () => {
    const {
      context,
      tools,
    } = createMockContext({
      legacy: true,
    });

    const session =
      registerWebMcpTools(
        createWorkflow(),
        legacyRuntime(context),
      );

    await session.ready;

    expect(tools.size)
      .toBe(3);

    await session.dispose();

    expect(tools.size)
      .toBe(0);

    expect(
      context.unregisterTool,
    ).toHaveBeenCalledTimes(3);

    for (const name of WEBMCP_TOOL_NAMES) {
      expect(
        context.unregisterTool,
      ).toHaveBeenCalledWith(name);
    }
  });

  it('serializes asynchronous cleanup before remount registration', async () => {
    const {
      context,
      tools,
    } = createMockContext({
      legacy: true,
    });

    const originalRegister =
      context.registerTool
        .getMockImplementation();

    let releaseRegistration;

    context.registerTool
      .mockImplementationOnce(
        async (descriptor) => {
          await new Promise(
            (resolve) => {
              releaseRegistration =
                resolve;
            },
          );

          return originalRegister(
            descriptor,
          );
        },
      );

    const runtime =
      legacyRuntime(context);

    const workflow =
      createWorkflow();

    const first =
      registerWebMcpTools(
        workflow,
        runtime,
      );

    await vi.waitFor(() => {
      expect(
        releaseRegistration,
      ).toBeTypeOf('function');
    });

    const cleanup =
      first.dispose();

    const second =
      registerWebMcpTools(
        workflow,
        runtime,
      );

    releaseRegistration();

    await expect(first.ready)
      .resolves.toMatchObject({
        status: 'disposed',
      });

    await cleanup;

    await expect(second.ready)
      .resolves.toMatchObject({
        status: 'registered',
      });

    expect(tools.size)
      .toBe(3);

    await second.dispose();

    expect(tools.size)
      .toBe(0);
  });

  it('executes a registered telemetry tool using the real backend', async () => {
    const app = createApp();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        const response =
          await request(app).get(url);

        return {
          ok:
            response.status >= 200 &&
            response.status < 300,

          status: response.status,

          json: async () =>
            response.body,
        };
      }),
    );

    const {
      context,
      tools,
    } = createMockContext();

    const session =
      registerWebMcpTools(
        createWorkflow(),
        modernRuntime(context),
      );

    try {
      await session.ready;

      const result = await tools
        .get('queryEvidenceTelemetry')
        .execute({
          reelId: 'reel-001',
        });

      expect(result)
        .toMatchObject({
          ok: true,

          data: {
            reelId: 'reel-001',

            fpsStabilityPercent: 75,
          },
        });
    } finally {
      await session.dispose();
    }
  });

  it('returns structured errors for invalid tool inputs', async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal(
      'fetch',
      fetchMock,
    );

    const {
      context,
      tools,
    } = createMockContext();

    const session =
      registerWebMcpTools(
        createWorkflow(),
        modernRuntime(context),
      );

    try {
      await session.ready;

      const result = await tools
        .get('compareBanTimeline')
        .execute({
          reelId: '../secret',
        });

      expect(result)
        .toMatchObject({
          ok: false,

          error: {
            code: 'INVALID_REEL_ID',
          },
        });

      expect(fetchMock)
        .not.toHaveBeenCalled();
    } finally {
      await session.dispose();
    }
  });

  it('fails closed when the native runtime has no consent client', async () => {
    const workflow =
      createWorkflow();

    const {
      context,
      tools,
    } = createMockContext();

    const session =
      registerWebMcpTools(
        workflow,
        modernRuntime(context),
      );

    try {
      await session.ready;

      const controller =
        new AbortController();

      const result = await tools
        .get('draftCommunityAppeal')
        .execute(
          appealInput(),
          {
            signal: controller.signal,
          },
        );

      expect(result)
        .toMatchObject({
          ok: false,

          error: {
            code: 'CONSENT_UNAVAILABLE',
          },
        });

      expect(
        workflow.getSnapshot(),
      ).toEqual([]);
    } finally {
      await session.dispose();
    }
  });

  it('forwards a compatible runtime client to the shared workflow', async () => {
    const workflow = {
      requestFromAgent:
        vi.fn().mockResolvedValue({
          status: 'cancelled',
          draft: null,
        }),
    };

    const client = {
      requestUserInteraction:
        vi.fn(),
    };

    const {
      context,
      tools,
    } = createMockContext({
      legacy: true,
    });

    const session =
      registerWebMcpTools(
        workflow,
        legacyRuntime(context),
      );

    try {
      await session.ready;

      const input =
        appealInput();

      const result = await tools
        .get('draftCommunityAppeal')
        .execute(input, client);

      expect(
        workflow.requestFromAgent,
      ).toHaveBeenCalledWith(
        input,
        expect.objectContaining({
          client,
          signal: expect.anything(),
        }),
      );

      expect(result)
        .toMatchObject({
          ok: true,

          data: {
            status: 'cancelled',
            draft: null,
          },
        });
    } finally {
      await session.dispose();
    }
  });

  it('honors an already aborted execution signal', async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal(
      'fetch',
      fetchMock,
    );

    const {
      context,
      tools,
    } = createMockContext();

    const session =
      registerWebMcpTools(
        createWorkflow(),
        modernRuntime(context),
      );

    try {
      await session.ready;

      const controller =
        new AbortController();

      controller.abort();

      const result = await tools
        .get('queryEvidenceTelemetry')
        .execute(
          { reelId: 'reel-001' },
          {
            signal: controller.signal,
          },
        );

      expect(result)
        .toMatchObject({
          ok: false,

          error: {
            code: 'REQUEST_CANCELLED',
          },
        });

      expect(fetchMock)
        .not.toHaveBeenCalled();
    } finally {
      await session.dispose();
    }
  });

  it('cancels in-flight tool execution during registry cleanup', async () => {
    let activeSignal;

    vi.stubGlobal(
      'fetch',
      vi.fn((_url, options) => {
        activeSignal =
          options.signal;

        return new Promise(
          (_resolve, reject) => {
            activeSignal
              .addEventListener(
                'abort',
                () => {
                  reject(
                    new DOMException(
                      'Aborted',
                      'AbortError',
                    ),
                  );
                },
                { once: true },
              );
          },
        );
      }),
    );

    const {
      context,
      tools,
    } = createMockContext();

    const session =
      registerWebMcpTools(
        createWorkflow(),
        modernRuntime(context),
      );

    await session.ready;

    const descriptor =
      tools.get(
        'queryEvidenceTelemetry',
      );

    const pending =
      descriptor.execute({
        reelId: 'reel-001',
      });

    expect(activeSignal)
      .toBeDefined();

    await session.dispose();

    expect(activeSignal.aborted)
      .toBe(true);

    await expect(pending)
      .resolves.toMatchObject({
        ok: false,

        error: {
          code: 'REQUEST_CANCELLED',
        },
      });

    expect(tools.size)
      .toBe(0);
  });
});