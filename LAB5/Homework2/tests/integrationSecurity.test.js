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
  createAppealWorkflow,
} from '../src/state/appealWorkflow.js';

import {
  createToolDescriptors,
} from '../src/agent/webmcpRegistry.js';

import {
  executeCopilotCommand,
} from '../src/agent/localCopilot.js';

function appealInput() {
  return {
    reelId: 'reel-001',

    verifiedData: {
      includeTelemetry: true,
      timelineEventIds: ['event-001'],
    },
  };
}

function compatibleTestClient() {
  return {
    requestUserInteraction:
      vi.fn(async (callback) => callback()),
  };
}

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,

    json: async () =>
      structuredClone(payload),
  };
}

describe('Cross-system integration and security', () => {
  let app;
  let repository;
  let workflow;
  let confirmDraft;
  let fetchMock;
  let controller;
  let currentTime;

  beforeEach(() => {
    currentTime = 1_800_000_000_000;

    repository =
      createEvidenceRepository();

    app = createApp({
      repository,
      now: () => currentTime,
    });

    confirmDraft =
      vi.fn().mockResolvedValue(true);

    workflow =
      createAppealWorkflow({
        confirmDraft,
        now: () => currentTime,
      });

    controller =
      new AbortController();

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
    controller.abort();

    vi.unstubAllGlobals();
  });

  function getTool(name) {
    return createToolDescriptors(
      workflow,
      controller.signal,
    ).find(
      (descriptor) =>
        descriptor.name === name,
    );
  }

  it('keeps both read-only tools isolated from evidence and draft mutations', async () => {
    const evidenceBefore =
      repository.listEvidence();

    const draftsBefore =
      workflow.getSnapshot();

    const telemetry =
      await executeCopilotCommand(
        'telemetry reel-001',
        workflow,
      );

    const timeline =
      await getTool(
        'compareBanTimeline',
      ).execute({
        reelId: 'reel-001',
      });

    expect(telemetry)
      .toMatchObject({
        ok: true,

        data: {
          fpsStabilityPercent: 75,
        },
      });

    expect(timeline)
      .toMatchObject({
        ok: true,

        data: {
          comparison: {
            status: 'complete',

            comparisons: [
              {
                differenceMilliseconds: 250,
              },
            ],
          },
        },
      });

    expect(
      workflow.getSnapshot(),
    ).toBe(draftsBefore);

    expect(
      repository.listEvidence(),
    ).toEqual(evidenceBefore);

    expect(confirmDraft)
      .not.toHaveBeenCalled();
  });

  it('rejects consent bypass attempts across execution paths', async () => {
    const maliciousInput = {
      ...appealInput(),
      approved: true,
    };

    const client =
      compatibleTestClient();

    const directResult =
      await getTool(
        'draftCommunityAppeal',
      ).execute(
        maliciousInput,
        client,
      );

    expect(directResult)
      .toMatchObject({
        ok: false,

        error: {
          code: 'INVALID_TOOL_INPUT',
        },
      });

    const chatResult =
      await executeCopilotCommand(
        'appeal reel-001 telemetry approved=true',
        workflow,
      );

    expect(chatResult)
      .toMatchObject({
        ok: false,

        error: {
          code: 'INVALID_COMMAND',
        },
      });

    expect(fetchMock)
      .not.toHaveBeenCalled();

    expect(confirmDraft)
      .not.toHaveBeenCalled();

    expect(
      client.requestUserInteraction,
    ).not.toHaveBeenCalled();

    expect(
      workflow.getSnapshot(),
    ).toEqual([]);
  });

  it('shares one draft store across compatible agent, chat, and human execution paths', async () => {
    const client =
      compatibleTestClient();

    const agentResult =
      await getTool(
        'draftCommunityAppeal',
      ).execute(
        appealInput(),
        client,
      );

    expect(agentResult)
      .toMatchObject({
        ok: true,

        data: {
          status: 'staged',
        },
      });

    const chatResult =
      await executeCopilotCommand(
        'appeal reel-001 telemetry timeline event-001',
        workflow,
      );

    expect(chatResult)
      .toMatchObject({
        ok: true,

        data: {
          status: 'already-staged',
        },
      });

    const humanResult =
      await workflow.requestFromHuman(
        appealInput(),
      );

    expect(humanResult.status)
      .toBe('already-staged');

    expect(
      workflow.getSnapshot(),
    ).toHaveLength(1);

    expect(humanResult.draft.id)
      .toBe(
        agentResult.data.draft.id,
      );

    expect(
      chatResult.data.draft.id,
    ).toBe(
      agentResult.data.draft.id,
    );

    expect(confirmDraft)
      .toHaveBeenCalledTimes(1);
  });

  it('prevents concurrent mutations across chat and human interfaces', async () => {
    let resolveApproval;

    confirmDraft.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveApproval = resolve;
        }),
    );

    const pending =
      executeCopilotCommand(
        'appeal reel-001 telemetry timeline event-001',
        workflow,
      );

    try {
      await vi.waitFor(() => {
        expect(resolveApproval)
          .toBeTypeOf('function');
      });

      await expect(
        workflow.requestFromHuman(
          appealInput(),
        ),
      ).rejects.toMatchObject({
        code: 'REQUEST_IN_PROGRESS',
      });

      expect(
        workflow.getSnapshot(),
      ).toEqual([]);
    } finally {
      resolveApproval?.(true);
    }

    await expect(pending)
      .resolves.toMatchObject({
        ok: true,

        data: {
          status: 'staged',
        },
      });

    expect(
      workflow.getSnapshot(),
    ).toHaveLength(1);
  });

  it('prevents staging after registry lifecycle cancellation during approval', async () => {
    let resolveApproval;

    confirmDraft.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveApproval = resolve;
        }),
    );

    const pending =
      getTool(
        'draftCommunityAppeal',
      ).execute(
        appealInput(),
        compatibleTestClient(),
      );

    try {
      await vi.waitFor(() => {
        expect(resolveApproval)
          .toBeTypeOf('function');
      });

      expect(
        workflow.getSnapshot(),
      ).toEqual([]);
    } finally {
      controller.abort();

      resolveApproval?.(true);
    }

    await expect(pending)
      .resolves.toMatchObject({
        ok: false,

        error: {
          code: 'REQUEST_CANCELLED',
        },
      });

    expect(
      workflow.getSnapshot(),
    ).toEqual([]);
  });

  it('blocks appeal staging when evidence retrieval exhausts the shared quota', async () => {
    for (
      let index = 0;
      index < 99;
      index += 1
    ) {
      await request(app)
        .get(
          '/api/v2/reels/reel-001/telemetry',
        )
        .expect(200);
    }

    const result =
      await executeCopilotCommand(
        'appeal reel-001 telemetry timeline event-001',
        workflow,
      );

    expect(result)
      .toMatchObject({
        ok: false,

        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          status: 429,
          retryAfterSeconds: 60,
        },
      });

    expect(confirmDraft)
      .not.toHaveBeenCalled();

    expect(
      workflow.getSnapshot(),
    ).toEqual([]);

    currentTime += 60_000;

    const retry =
      await executeCopilotCommand(
        'appeal reel-001 telemetry timeline event-001',
        workflow,
      );

    expect(retry)
      .toMatchObject({
        ok: true,

        data: {
          status: 'staged',
        },
      });

    expect(
      workflow.getSnapshot(),
    ).toHaveLength(1);
  }, 15_000);

  it('rejects inconsistent evidence responses before consent', async () => {
    const response =
      await request(app)
        .get(
          '/api/v2/reels/reel-001/telemetry',
        );

    const tamperedPayload =
      structuredClone(response.body);

    tamperedPayload
      .fpsStabilityPercent = 100;

    fetchMock.mockResolvedValueOnce(
      jsonResponse(tamperedPayload),
    );

    const result =
      await executeCopilotCommand(
        'appeal reel-001 telemetry',
        workflow,
      );

    expect(result)
      .toMatchObject({
        ok: false,

        error: {
          code: 'INVALID_RESPONSE',
        },
      });

    expect(confirmDraft)
      .not.toHaveBeenCalled();

    expect(
      workflow.getSnapshot(),
    ).toEqual([]);
  });

  it('exposes no backend evidence or appeal mutation endpoint', async () => {
    const evidenceBefore =
      repository.listEvidence();

    await request(app)
      .post('/api/v2/reels')
      .send({
        id: 'injected-reel',
      })
      .expect(404);

    await request(app)
      .patch(
        '/api/v2/reels/reel-001/telemetry',
      )
      .send({
        desyncMilliseconds: 0,
      })
      .expect(404);

    await request(app)
      .delete(
        '/api/v2/reels/reel-001',
      )
      .expect(404);

    await request(app)
      .post('/api/v2/appeals')
      .send({
        approved: true,
      })
      .expect(404);

    expect(
      repository.listEvidence(),
    ).toEqual(evidenceBefore);

    expect(
      workflow.getSnapshot(),
    ).toEqual([]);
  });
});