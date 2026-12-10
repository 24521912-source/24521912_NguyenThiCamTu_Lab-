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
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import '@testing-library/jest-dom/vitest';

import ChatCopilot
  from '../src/components/ChatCopilot.jsx';

import {
  executeCopilotCommand,
} from '../src/agent/localCopilot.js';

vi.mock(
  '../src/agent/localCopilot.js',
  () => ({
    executeCopilotCommand: vi.fn(),
  }),
);

const workflow = {};

function submitCommand(command) {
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

beforeEach(() => {
  vi.mocked(
    executeCopilotCommand,
  ).mockReset();
});

afterEach(() => {
  cleanup();
});

describe('Chat Copilot interface', () => {
  it('renders accessible command controls', () => {
    render(
      <ChatCopilot
        workflow={workflow}
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Chat Copilot',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(
        'Copilot command',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('log', {
        name: 'Copilot conversation',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Send',
      }),
    ).toBeDisabled();
  });

  it('displays structured execution results', async () => {
    vi.mocked(
      executeCopilotCommand,
    ).mockResolvedValue({
      ok: true,

      toolName:
        'queryEvidenceTelemetry',

      data: {
        reelId: 'reel-001',
        fpsStabilityPercent: 75,
      },
    });

    render(
      <ChatCopilot
        workflow={workflow}
      />,
    );

    submitCommand(
      'telemetry reel-001',
    );

    expect(
      await screen.findByText(
        'queryEvidenceTelemetry',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(
        'Structured tool result',
      ),
    ).toHaveTextContent(
      '"fpsStabilityPercent": 75',
    );

    expect(
      executeCopilotCommand,
    ).toHaveBeenCalledWith(
      'telemetry reel-001',

      workflow,

      expect.objectContaining({
        signal: expect.anything(),
      }),
    );
  });

  it('displays cancellation and prevents concurrent submissions', async () => {
    let activeSignal;

    vi.mocked(
      executeCopilotCommand,
    ).mockImplementation(
      (_command, _workflow, { signal }) => {
        activeSignal = signal;

        return new Promise((resolve) => {
          signal.addEventListener(
            'abort',

            () => {
              resolve({
                ok: false,

                error: {
                  code: 'REQUEST_CANCELLED',

                  message:
                    'Request cancelled.',
                },
              });
            },

            { once: true },
          );
        });
      },
    );

    render(
      <ChatCopilot
        workflow={workflow}
      />,
    );

    submitCommand(
      'telemetry reel-001',
    );

    expect(
      screen.getByRole('button', {
        name: 'Send',
      }),
    ).toBeDisabled();

    expect(
      screen.getByLabelText(
        'Copilot command',
      ),
    ).toBeDisabled();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cancel request',
      }),
    );

    expect(activeSignal.aborted)
      .toBe(true);

    expect(
      await screen.findByText(
        /REQUEST_CANCELLED/,
      ),
    ).toBeInTheDocument();

    expect(
      executeCopilotCommand,
    ).toHaveBeenCalledTimes(1);
  });

  it('renders untrusted message content as plain text', async () => {
    const message =
      '<img src=x onerror=alert(1)>';

    vi.mocked(
      executeCopilotCommand,
    ).mockResolvedValue({
      ok: false,

      error: {
        code: 'INVALID_COMMAND',
        message: 'Invalid command.',
      },
    });

    const { container } = render(
      <ChatCopilot
        workflow={workflow}
      />,
    );

    submitCommand(message);

    expect(
      await screen.findByText(message),
    ).toBeInTheDocument();

    expect(
      await screen.findByText(
        /INVALID_COMMAND/,
      ),
    ).toBeInTheDocument();

    expect(
      container.querySelector('img'),
    ).toBeNull();
  });

  it('aborts an active execution when unmounted', async () => {
    let activeSignal;
    let resolveExecution;

    vi.mocked(
      executeCopilotCommand,
    ).mockImplementation(
      (_command, _workflow, { signal }) => {
        activeSignal = signal;

        return new Promise((resolve) => {
          resolveExecution = resolve;
        });
      },
    );

    const { unmount } = render(
      <ChatCopilot
        workflow={workflow}
      />,
    );

    submitCommand(
      'timeline reel-001',
    );

    unmount();

    expect(activeSignal.aborted)
      .toBe(true);

    await act(async () => {
      resolveExecution({
        ok: false,

        error: {
          code: 'REQUEST_CANCELLED',
        },
      });
    });
  });
});