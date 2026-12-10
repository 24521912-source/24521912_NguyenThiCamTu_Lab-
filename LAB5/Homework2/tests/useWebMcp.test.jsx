// @vitest-environment jsdom

import {
  StrictMode,
} from 'react';

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  cleanup,
  renderHook,
  waitFor,
} from '@testing-library/react';

import {
  useWebMcp,
} from '../src/hooks/useWebMcp.js';

import {
  createAppealWorkflow,
} from '../src/state/appealWorkflow.js';

function createRuntime() {
  const tools = new Map();

  const context = {
    registerTool: vi.fn(
      async (descriptor, { signal }) => {
        signal.throwIfAborted();

        if (
          tools.has(descriptor.name)
        ) {
          throw new Error(
            'Duplicate tool registration.',
          );
        }

        tools.set(
          descriptor.name,
          descriptor,
        );

        signal.addEventListener(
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

  return {
    tools,
    context,

    runtime: {
      documentRef: {
        modelContext: context,
      },

      navigatorRef: {},
    },
  };
}

function StrictWrapper({ children }) {
  return (
    <StrictMode>
      {children}
    </StrictMode>
  );
}

afterEach(() => {
  cleanup();
});

describe('useWebMcp lifecycle', () => {
  it('registers exactly three tools under React StrictMode', async () => {
    const {
      tools,
      runtime,
    } = createRuntime();

    const workflow =
      createAppealWorkflow();

    const {
      result,
      unmount,
    } = renderHook(
      () =>
        useWebMcp(
          workflow,
          runtime,
        ),

      {
        wrapper: StrictWrapper,
      },
    );

    await waitFor(() => {
      expect(
        result.current.status,
      ).toBe('registered');

      expect(tools.size)
        .toBe(3);
    });

    expect(
      result.current.toolNames,
    ).toEqual([
      'queryEvidenceTelemetry',
      'compareBanTimeline',
      'draftCommunityAppeal',
    ]);

    unmount();

    await waitFor(() => {
      expect(tools.size)
        .toBe(0);
    });
  });

  it('does not register tools again after an unrelated rerender', async () => {
    const {
      context,
      tools,
      runtime,
    } = createRuntime();

    const workflow =
      createAppealWorkflow();

    const {
      result,
      rerender,
      unmount,
    } = renderHook(
      () =>
        useWebMcp(
          workflow,
          runtime,
        ),
    );

    await waitFor(() => {
      expect(
        result.current.status,
      ).toBe('registered');
    });

    expect(
      context.registerTool,
    ).toHaveBeenCalledTimes(3);

    rerender();

    expect(
      context.registerTool,
    ).toHaveBeenCalledTimes(3);

    expect(tools.size)
      .toBe(3);

    unmount();

    await waitFor(() => {
      expect(tools.size)
        .toBe(0);
    });
  });

  it('supports browsers without WebMCP', async () => {
    const workflow =
      createAppealWorkflow();

    const runtime = {
      documentRef: {},
      navigatorRef: {},
    };

    const { result } = renderHook(
      () =>
        useWebMcp(
          workflow,
          runtime,
        ),
    );

    await waitFor(() => {
      expect(
        result.current.status,
      ).toBe('unsupported');
    });

    expect(
      result.current.toolNames,
    ).toEqual([]);
  });
});