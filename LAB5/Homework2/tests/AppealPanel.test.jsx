// @vitest-environment jsdom

import {
  afterEach,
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
} from '@testing-library/react';

import '@testing-library/jest-dom/vitest';

import AppealPanel
  from '../src/components/AppealPanel.jsx';

function createTestWorkflow() {
  let drafts = [];

  const listeners = new Set();

  return {
    getSnapshot: () => drafts,

    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },

    requestFromHuman: vi.fn(),

    emitDrafts(nextDrafts) {
      drafts = nextDrafts;

      for (const listener of listeners) {
        listener();
      }
    },
  };
}

afterEach(() => {
  cleanup();
});

describe('Appeal panel', () => {
  it('renders accessible evidence controls', () => {
    const workflow =
      createTestWorkflow();

    render(
      <AppealPanel
        reelId="reel-001"
        workflow={workflow}
      />,
    );

    expect(
      screen.getByRole('checkbox', {
        name: 'Include telemetry observations',
      }),
    ).toBeChecked();

    expect(
      screen.getByLabelText(
        'Timeline event IDs',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Staged drafts (0)',
      }),
    ).toBeInTheDocument();
  });

  it('submits evidence references through the human workflow', async () => {
    const workflow =
      createTestWorkflow();

    workflow.requestFromHuman
      .mockResolvedValue({
        status: 'cancelled',
        draft: null,
      });

    render(
      <AppealPanel
        reelId="reel-001"
        workflow={workflow}
      />,
    );

    fireEvent.change(
      screen.getByLabelText(
        'Timeline event IDs',
      ),
      {
        target: {
          value: 'event-001',
        },
      },
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Review and stage draft',
      }),
    );

    expect(
      await screen.findByText(
        'Approval cancelled. No draft was staged.',
      ),
    ).toBeInTheDocument();

    expect(
      workflow.requestFromHuman,
    ).toHaveBeenCalledWith(
      {
        reelId: 'reel-001',

        verifiedData: {
          includeTelemetry: true,

          timelineEventIds: [
            'event-001',
          ],
        },
      },
      expect.objectContaining({
        signal: expect.anything(),
      }),
    );
  });

  it('displays drafts received from the shared store', () => {
    const workflow =
      createTestWorkflow();

    render(
      <AppealPanel
        reelId="reel-001"
        workflow={workflow}
      />,
    );

    act(() => {
      workflow.emitDrafts([
        {
          id: 'draft-1',
          reelId: 'reel-001',

          text:
            'DEMONSTRATION ONLY',
        },
      ]);
    });

    expect(
      screen.getByRole('heading', {
        name: 'Staged drafts (1)',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'DEMONSTRATION ONLY',
      ),
    ).toBeInTheDocument();
  });

  it('displays errors without creating a draft', async () => {
    const workflow =
      createTestWorkflow();

    workflow.requestFromHuman
      .mockRejectedValue(
        new Error(
          'The requested telemetry is unavailable.',
        ),
      );

    render(
      <AppealPanel
        reelId="reel-003"
        workflow={workflow}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Review and stage draft',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'The requested telemetry is unavailable.',
    );

    expect(
      screen.getByRole('heading', {
        name: 'Staged drafts (0)',
      }),
    ).toBeInTheDocument();
  });
});