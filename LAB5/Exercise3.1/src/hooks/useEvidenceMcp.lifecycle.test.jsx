import { act, renderHook, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { evidenceClips } from '../data/evidenceClips';
import { EVIDENCE_TOOL_NAME } from '../mcp/evidenceTool';
import {
    createMockModelContext,
    installModelContext,
    removeModelContext,
} from '../test/mockModelContext';
import { useEvidenceMcp } from './useEvidenceMcp';

/*
 * Lifecycle and safety tests. All WebMCP calls go to the TEST MOCK in
 * src/test/mockModelContext.js; they do not prove native browser support.
 */

afterEach(() => {
    removeModelContext();
    vi.restoreAllMocks();
});

function signalsOf(modelContext) {
    return modelContext.registerTool.mock.calls.map(([, options]) => options.signal);
}

function HookProbe() {
    const { status } = useEvidenceMcp();
    return <p>{status}</p>;
}

describe('useEvidenceMcp lifecycle', () => {
    it('does not register during render', () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);

        const html = renderToString(<HookProbe />);

        expect(html).toContain('registering');
        expect(modelContext.registerTool).not.toHaveBeenCalled();
    });

    it('leaves exactly one registration under React Strict Mode', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);

        const { result, unmount } = renderHook(() => useEvidenceMcp(), {
            reactStrictMode: true,
        });

        await waitFor(() => expect(result.current.status).toBe('registered'));

        const [firstSignal, secondSignal] = signalsOf(modelContext);
        expect(modelContext.registerTool).toHaveBeenCalledTimes(2);
        expect(firstSignal.aborted).toBe(true);
        expect(secondSignal.aborted).toBe(false);
        expect(modelContext.tools.size).toBe(1);
        expect(modelContext.tools.get(EVIDENCE_TOOL_NAME).signal).toBe(secondSignal);

        unmount();

        expect(secondSignal.aborted).toBe(true);
        expect(modelContext.tools.size).toBe(0);
    });

    it('handles repeated mounting and unmounting', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);

        for (let cycle = 1; cycle <= 3; cycle += 1) {
            const { result, unmount } = renderHook(() => useEvidenceMcp());

            await waitFor(() => expect(result.current.status).toBe('registered'));
            expect(modelContext.tools.size).toBe(1);

            unmount();

            expect(modelContext.tools.size).toBe(0);
        }

        expect(modelContext.registerTool).toHaveBeenCalledTimes(3);
    });

    it('pairs every successful registration with a cleanup', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);

        const first = renderHook(() => useEvidenceMcp(), { reactStrictMode: true });
        await waitFor(() => expect(first.result.current.status).toBe('registered'));
        first.unmount();

        const second = renderHook(() => useEvidenceMcp());
        await waitFor(() => expect(second.result.current.status).toBe('registered'));
        second.unmount();

        const signals = signalsOf(modelContext);
        expect(signals.length).toBeGreaterThan(0);
        signals.forEach((signal) => expect(signal.aborted).toBe(true));
        expect(modelContext.tools.size).toBe(0);
    });

    it('does not remove another component\'s tool when its own registration fails', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);

        const owner = renderHook(() => useEvidenceMcp());
        await waitFor(() => expect(owner.result.current.status).toBe('registered'));
        const ownerSignal = signalsOf(modelContext)[0];

        const duplicate = renderHook(() => useEvidenceMcp());
        await waitFor(() =>
            expect(duplicate.result.current).toEqual({
                status: 'error',
                errorName: 'InvalidStateError',
            }),
        );

        duplicate.unmount();

        expect(ownerSignal.aborted).toBe(false);
        expect(modelContext.tools.get(EVIDENCE_TOOL_NAME).signal).toBe(ownerSignal);

        owner.unmount();

        expect(modelContext.tools.size).toBe(0);
    });

    it('keeps the current status when a stale Strict Mode registration fails late', async () => {
        const pending = [];
        const registerTool = vi.fn(
            () =>
                new Promise((resolve, reject) => {
                    pending.push({ resolve, reject });
                }),
        );
        installModelContext({ registerTool });

        const { result } = renderHook(() => useEvidenceMcp(), { reactStrictMode: true });
        expect(registerTool).toHaveBeenCalledTimes(2);
        const [stale, current] = pending;

        await act(async () => {
            current.resolve();
        });
        expect(result.current.status).toBe('registered');

        await act(async () => {
            stale.reject(new DOMException('Registration aborted', 'AbortError'));
        });
        expect(result.current).toEqual({ status: 'registered', errorName: null });
    });

    it('keeps the current error when a stale Strict Mode registration succeeds late', async () => {
        const pending = [];
        const registerTool = vi.fn(
            () =>
                new Promise((resolve, reject) => {
                    pending.push({ resolve, reject });
                }),
        );
        installModelContext({ registerTool });

        const { result } = renderHook(() => useEvidenceMcp(), { reactStrictMode: true });
        const [stale, current] = pending;

        await act(async () => {
            current.reject(new DOMException('Blocked by policy', 'NotAllowedError'));
        });
        await act(async () => {
            stale.resolve();
        });

        expect(result.current).toEqual({ status: 'error', errorName: 'NotAllowedError' });
    });

    it('ignores a registration that settles after unmount', async () => {
        let resolveRegistration;
        const registerTool = vi.fn(
            () =>
                new Promise((resolve) => {
                    resolveRegistration = resolve;
                }),
        );
        installModelContext({ registerTool });

        const { result, unmount } = renderHook(() => useEvidenceMcp());
        const { signal } = registerTool.mock.calls[0][1];

        unmount();
        await act(async () => {
            resolveRegistration();
        });

        expect(signal.aborted).toBe(true);
        expect(result.current.status).toBe('registering');
    });
});

describe('useEvidenceMcp safety', () => {
    it('executes the registered tool without mutating application data', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);
        const snapshot = structuredClone(evidenceClips);

        const { result } = renderHook(() => useEvidenceMcp());
        await waitFor(() => expect(result.current.status).toBe('registered'));

        const { tool } = modelContext.tools.get(EVIDENCE_TOOL_NAME);
        const output = await tool.execute(
            { player: 'nova' },
            { signal: new AbortController().signal },
        );
        output.clips[0].title = 'Changed by agent';
        output.clips[0].telemetry.fps = 1;

        expect(output.count).toBe(3);
        expect(evidenceClips).toEqual(snapshot);
        expect(result.current.status).toBe('registered');
    });

    it('restores the mocked browser API after each test', () => {
        expect('modelContext' in document).toBe(false);

        installModelContext(createMockModelContext());
        expect('modelContext' in document).toBe(true);

        removeModelContext();
        expect('modelContext' in document).toBe(false);
    });
});
