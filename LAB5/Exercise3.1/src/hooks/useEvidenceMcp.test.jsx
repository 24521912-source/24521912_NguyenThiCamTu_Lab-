import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVIDENCE_TOOL_NAME, evidenceTool } from '../mcp/evidenceTool';
import {
    createMockModelContext,
    installModelContext,
    removeModelContext,
} from '../test/mockModelContext';
import { getModelContext, useEvidenceMcp } from './useEvidenceMcp';

afterEach(() => {
    removeModelContext();
    vi.restoreAllMocks();
});

describe('getModelContext', () => {
    it('returns null when document.modelContext is missing', () => {
        expect(getModelContext()).toBeNull();
    });

    it('returns null when registerTool is not a function', () => {
        installModelContext({ registerTool: 'not a function' });

        expect(getModelContext()).toBeNull();
    });

    it('returns the model context when registerTool is available', () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);

        expect(getModelContext()).toBe(modelContext);
    });
});

describe('useEvidenceMcp (mocked document.modelContext)', () => {
    it('reports unsupported and does not crash without WebMCP', () => {
        const { result } = renderHook(() => useEvidenceMcp());

        expect(result.current).toEqual({ status: 'unsupported', errorName: null });
    });

    it('reports unsupported when the API shape is incomplete', () => {
        installModelContext({});

        const { result } = renderHook(() => useEvidenceMcp());

        expect(result.current.status).toBe('unsupported');
    });

    it('registers the evidence tool with an AbortSignal on mount', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);

        const { result } = renderHook(() => useEvidenceMcp());

        await waitFor(() => expect(result.current.status).toBe('registered'));
        expect(modelContext.registerTool).toHaveBeenCalledTimes(1);

        const [tool, options] = modelContext.registerTool.mock.calls[0];
        expect(tool).toBe(evidenceTool);
        expect(options.signal).toBeInstanceOf(AbortSignal);
        expect(options.signal.aborted).toBe(false);
        expect(modelContext.tools.has(EVIDENCE_TOOL_NAME)).toBe(true);
    });

    it('starts in the registering state while registration is pending', () => {
        installModelContext({ registerTool: vi.fn(() => new Promise(() => {})) });

        const { result } = renderHook(() => useEvidenceMcp());

        expect(result.current).toEqual({ status: 'registering', errorName: null });
    });

    it('aborts the registration signal and removes the tool on unmount', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);

        const { result, unmount } = renderHook(() => useEvidenceMcp());
        await waitFor(() => expect(result.current.status).toBe('registered'));
        const { signal } = modelContext.registerTool.mock.calls[0][1];

        unmount();

        expect(signal.aborted).toBe(true);
        expect(modelContext.tools.has(EVIDENCE_TOOL_NAME)).toBe(false);
    });

    it('reports an error when registration rejects', async () => {
        installModelContext({
            registerTool: vi.fn(() =>
                Promise.reject(new DOMException('Blocked by policy', 'NotAllowedError')),
            ),
        });

        const { result } = renderHook(() => useEvidenceMcp());

        await waitFor(() =>
            expect(result.current).toEqual({ status: 'error', errorName: 'NotAllowedError' }),
        );
    });

    it('reports an error when registerTool throws synchronously', async () => {
        installModelContext({
            registerTool: vi.fn(() => {
                throw new TypeError('Invalid tool');
            }),
        });

        const { result } = renderHook(() => useEvidenceMcp());

        await waitFor(() =>
            expect(result.current).toEqual({ status: 'error', errorName: 'TypeError' }),
        );
    });

    it('uses a generic error name for non-Error rejection values', async () => {
        installModelContext({ registerTool: vi.fn(() => Promise.reject('boom')) });

        const { result } = renderHook(() => useEvidenceMcp());

        await waitFor(() =>
            expect(result.current).toEqual({ status: 'error', errorName: 'Error' }),
        );
    });
});
