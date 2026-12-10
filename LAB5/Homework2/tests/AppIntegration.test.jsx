// @vitest-environment jsdom

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import '@testing-library/jest-dom/vitest';

import App from '../src/App.jsx';

import {
  evidenceFixtures,
} from '../server/data/evidenceFixtures.js';

import {
  calculateFpsStabilityPercent,
} from '../src/domain/evidence.js';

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

function mockEvidenceApi(url) {
  if (url.startsWith('/api/v2/reels?')) {
    return Promise.resolve(
      jsonResponse({
        items: evidenceFixtures.map(
          (record) => ({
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
          }),
        ),

        pagination: {
          page: 1,
          limit: 10,
          total: evidenceFixtures.length,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      }),
    );
  }

  const match = url.match(
    /^\/api\/v2\/reels\/([^/]+)\/(telemetry|timeline)$/,
  );

  if (!match) {
    return Promise.reject(
      new Error('Unexpected API request.'),
    );
  }

  const [, reelId, resource] = match;

  const record =
    evidenceFixtures.find(
      (item) =>
        item.id === reelId,
    );

  if (!record) {
    return Promise.resolve(
      jsonResponse(
        {
          error: {
            code: 'EVIDENCE_NOT_FOUND',
            message: 'Evidence not found.',
          },
        },
        404,
      ),
    );
  }

  if (resource === 'telemetry') {
    return Promise.resolve(
      jsonResponse({
        reelId: record.id,
        provenance: record.provenance,
        telemetry: record.telemetry,

        fpsStabilityPercent:
          calculateFpsStabilityPercent(
            record.telemetry,
          ),

        fpsStabilityToleranceMilliseconds: 2,

        units: {
          targetFps: 'fps',
          frameDeltaMilliseconds: 'ms',
          verticalRecoilAngleDegrees: 'degrees',
          desyncMilliseconds: 'ms',
          fpsStabilityPercent: '%',
        },

        limitations: [
          'Synthetic demonstration data.',
        ],
      }),
    );
  }

  return Promise.resolve(
    jsonResponse({
      reelId: record.id,
      provenance: record.provenance,
      timeline: record.timeline,

      limitations: [
        'Timeline records do not establish guilt or innocence.',
      ],
    }),
  );
}

function sendCommand(command) {
  fireEvent.change(
    screen.getByLabelText(
      'Copilot command',
    ),

    {
      target: {
        value: command,
      },
    },
  );

  fireEvent.click(
    screen.getByRole('button', {
      name: 'Send',
    }),
  );
}

function getConversation() {
  return within(
    screen.getByRole('log', {
      name: 'Copilot conversation',
    }),
  );
}

describe('Full application integration', () => {
  let confirmSpy;

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(mockEvidenceApi),
    );

    confirmSpy = vi.spyOn(
      window,
      'confirm',
    ).mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();

    vi.unstubAllGlobals();

    vi.restoreAllMocks();
  });

  it('stages an approved chat appeal in the shared human interface', async () => {
    render(<App />);

    expect(
      await screen.findByRole(
        'heading',
        {
          name: 'Staged drafts (0)',
        },
      ),
    ).toBeInTheDocument();

    sendCommand(
      'appeal reel-001 telemetry timeline event-001',
    );

    expect(
      await getConversation().findByText(
        /"status": "staged"/,
      ),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole(
        'heading',
        {
          name: 'Staged drafts (1)',
        },
      ),
    ).toBeInTheDocument();

    expect(confirmSpy)
      .toHaveBeenCalledTimes(1);

    expect(confirmSpy)
      .toHaveBeenCalledWith(
        expect.stringContaining(
          'DEMONSTRATION ONLY',
        ),
      );

    expect(
      screen.getByRole('heading', {
        name: 'draft-1 · reel-001',
      }),
    ).toBeInTheDocument();
  });

  it('preserves approved drafts after cancellation and clearing chat', async () => {
    confirmSpy
      .mockReturnValueOnce(true)
      .mockReturnValueOnce(false);

    render(<App />);

    await screen.findByRole(
      'heading',
      {
        name: 'Staged drafts (0)',
      },
    );

    sendCommand(
      'appeal reel-001 telemetry',
    );

    await getConversation().findByText(
      /"status": "staged"/,
    );

    sendCommand(
      'appeal reel-002 telemetry',
    );

    expect(
      await getConversation().findByText(
        /"status": "cancelled"/,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Staged drafts (1)',
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clear chat',
      }),
    );

    expect(
      getConversation().queryByText(
        /"status": "cancelled"/,
      ),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Staged drafts (1)',
      }),
    ).toBeInTheDocument();

    expect(confirmSpy)
      .toHaveBeenCalledTimes(2);
  });

  it('preserves conversation history while switching evidence records', async () => {
    render(<App />);

    const secondEvidence =
      await screen.findByRole(
        'button',
        {
          name: /reel-002/,
        },
      );

    sendCommand(
      'telemetry reel-001',
    );

    expect(
      await getConversation().findByText(
        /"fpsStabilityPercent": 75/,
      ),
    ).toBeInTheDocument();

    fireEvent.click(secondEvidence);

    expect(
      await screen.findByText('100 %'),
    ).toBeInTheDocument();

    expect(
      getConversation().getByText(
        /"fpsStabilityPercent": 75/,
      ),
    ).toBeInTheDocument();

    expect(secondEvidence)
      .toHaveAttribute(
        'aria-pressed',
        'true',
      );

    expect(confirmSpy)
      .not.toHaveBeenCalled();
  });
});