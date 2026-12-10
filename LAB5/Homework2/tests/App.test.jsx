// @vitest-environment jsdom

import { StrictMode } from 'react';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import '@testing-library/jest-dom/vitest';

import App from '../src/App.jsx';

import {
  evidenceFixtures,
} from '../server/data/evidenceFixtures.js';

import {
  calculateFpsStabilityPercent,
} from '../src/domain/evidence.js';

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => structuredClone(payload),
  };
}

function createSummary(record) {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    provenance: record.provenance,
    telemetryAvailable: record.telemetry !== null,

    timelineSummary: {
      banLogCount: record.timeline.banLog.length,
      handcamCount: record.timeline.handcam.length,
    },
  };
}

function createListing(
  records = evidenceFixtures,
  paginationOverrides = {},
) {
  return {
    items: records.map(createSummary),

    pagination: {
      page: 1,
      limit: 10,
      total: records.length,
      totalPages: records.length > 0 ? 1 : 0,
      hasNext: false,
      hasPrevious: false,
      ...paginationOverrides,
    },
  };
}

function createTelemetry(record) {
  return {
    reelId: record.id,
    provenance: record.provenance,
    telemetry: record.telemetry,

    fpsStabilityPercent:
      calculateFpsStabilityPercent(record.telemetry),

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
  };
}

function createTimeline(record) {
  return {
    reelId: record.id,
    provenance: record.provenance,
    timeline: record.timeline,

    limitations: [
      'Timeline records do not establish guilt or innocence.',
    ],
  };
}

function defaultFetch(url) {
  if (url.startsWith('/api/v2/reels?')) {
    return Promise.resolve(
      jsonResponse(createListing()),
    );
  }

  const match = url.match(
    /^\/api\/v2\/reels\/([^/]+)\/(telemetry|timeline)$/,
  );

  if (match) {
    const [, reelId, resource] = match;

    const record = evidenceFixtures.find(
      (item) => item.id === reelId,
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

    const payload =
      resource === 'telemetry'
        ? createTelemetry(record)
        : createTimeline(record);

    return Promise.resolve(
      jsonResponse(payload),
    );
  }

  return Promise.reject(
    new Error(`Unexpected test request: ${url}`),
  );
}

describe('Evidence review application', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn(defaultFetch);

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders the application heading and main landmark', async () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: 'Evidence & Chat Copilot',
        level: 1,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('main'),
    ).toBeInTheDocument();

    expect(
      await screen.findByText('75 %'),
    ).toBeInTheDocument();
  });

  it('displays the loading state while requesting evidence', async () => {
    let resolveListing;

    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveListing = resolve;
        }),
    );

    render(<App />);

    expect(
      screen.getByText('Loading evidence library...'),
    ).toBeInTheDocument();

    await act(async () => {
      resolveListing(
        jsonResponse(createListing()),
      );
    });

    expect(
      await screen.findByText('75 %'),
    ).toBeInTheDocument();
  });

  it('selects the first evidence record and displays its measurements', async () => {
    render(<App />);

    expect(
      await screen.findByText('75 %'),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: /reel-001/,
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByText('2.4 °'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('18 ms'),
    ).toBeInTheDocument();

    expect(
      await screen.findByText(
        '2026-12-01T10:00:00.250+07:00',
      ),
    ).toBeInTheDocument();
  });

  it('displays missing measurements without converting them to zero', async () => {
    render(<App />);

    const secondEvidence =
      await screen.findByRole('button', {
        name: /reel-002/,
      });

    fireEvent.click(secondEvidence);

    expect(
      await screen.findByText('100 %'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Unavailable'),
    ).toBeInTheDocument();

    expect(secondEvidence).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(
      screen.queryByText('2.4 °'),
    ).not.toBeInTheDocument();
  });

  it('handles completely unavailable telemetry and timeline data', async () => {
    render(<App />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: /reel-003/,
      }),
    );

    expect(
      await screen.findByText(
        'Telemetry is unavailable for this evidence.',
      ),
    ).toBeInTheDocument();

    expect(
      await screen.findByText(
        'No ban-log records available.',
      ),
    ).toBeInTheDocument();

    expect(
      await screen.findByText(
        'No handcam records available.',
      ),
    ).toBeInTheDocument();
  });

  it('shows an error and allows retrying the evidence listing', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Network failure'),
    );

    render(<App />);

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Unable to load evidence library.',
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Retry evidence library',
      }),
    );

    expect(
      await screen.findByText('75 %'),
    ).toBeInTheDocument();
  });

  it('keeps telemetry visible when the timeline request fails', async () => {
    fetchMock.mockImplementation((url) => {
      if (url.endsWith('/timeline')) {
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: 'INTERNAL_SERVER_ERROR',
                message: 'Timeline unavailable.',
              },
            },
            500,
          ),
        );
      }

      return defaultFetch(url);
    });

    render(<App />);

    expect(
      await screen.findByText('75 %'),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Unable to load timeline.',
    );

    fetchMock.mockImplementation(defaultFetch);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Retry timeline',
      }),
    );

    expect(
      await screen.findByText(
        '2026-12-01T10:00:00+07:00',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('75 %'),
    ).toBeInTheDocument();
  });

  it('shows a useful empty state when the evidence list is empty', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(createListing([])),
    );

    render(<App />);

    expect(
      await screen.findByText(
        'No evidence is available on this page.',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'No evidence selected',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Next',
      }),
    ).toBeDisabled();
  });

  it('supports navigating between evidence pages', async () => {
    fetchMock.mockImplementation((url) => {
      if (url.includes('?page=1')) {
        return Promise.resolve(
          jsonResponse(
            createListing(
              evidenceFixtures.slice(0, 2),
              {
                total: 3,
                totalPages: 2,
                hasNext: true,
              },
            ),
          ),
        );
      }

      if (url.includes('?page=2')) {
        return Promise.resolve(
          jsonResponse(
            createListing(
              evidenceFixtures.slice(2),
              {
                page: 2,
                total: 3,
                totalPages: 2,
                hasPrevious: true,
              },
            ),
          ),
        );
      }

      return defaultFetch(url);
    });

    render(<App />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Next',
      }),
    );

    expect(
      await screen.findByText('Page 2 of 2'),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('button', {
        name: /reel-003/,
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.queryByRole('button', {
        name: /reel-001/,
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Previous',
      }),
    );

    expect(
      await screen.findByText('Page 1 of 2'),
    ).toBeInTheDocument();
  });

  it('aborts obsolete requests and ignores stale telemetry responses', async () => {
    let resolveOldTelemetry;
    let oldSignal;

    fetchMock.mockImplementation(
      (url, options) => {
        if (
          url.endsWith('/reel-001/telemetry')
        ) {
          oldSignal = options.signal;

          return new Promise((resolve) => {
            resolveOldTelemetry = resolve;
          });
        }

        return defaultFetch(url);
      },
    );

    render(<App />);

    await waitFor(() => {
      expect(oldSignal).toBeDefined();
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /reel-002/,
      }),
    );

    expect(
      await screen.findByText('100 %'),
    ).toBeInTheDocument();

    expect(oldSignal.aborted).toBe(true);

    await act(async () => {
      resolveOldTelemetry(
        jsonResponse(
          createTelemetry(evidenceFixtures[0]),
        ),
      );
    });

    expect(
      screen.getByText('100 %'),
    ).toBeInTheDocument();

    expect(
      screen.queryByText('75 %'),
    ).not.toBeInTheDocument();
  });

  it('renders correctly under React StrictMode', async () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    expect(
      await screen.findByText('75 %'),
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole('heading', {
        name: 'Evidence & Chat Copilot',
      }),
    ).toHaveLength(1);
  });
});