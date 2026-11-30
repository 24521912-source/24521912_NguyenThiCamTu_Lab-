import { StrictMode } from 'react';
import { act, render, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockModelContext, installModelContext, removeModelContext } from '../test/mockModelContext';
import { createSendSupportMessage } from '../tools/sendSupportMessage';
import { withUserInteraction } from '../webmcp/supportMessageTool';
import { useSupportMessageTool } from './useSupportMessageTool';

afterEach(() => {
    removeModelContext();
});

function approveConsent() {
    return vi.fn(async (request) => ({ approved: true, requestId: request.requestId }));
}

function createSender(transport = vi.fn(async (request) => ({ id: 'mock-1', transport: 'mock', ...request }))) {
    return { transport, send: createSendSupportMessage({ transport }) };
}

function Probe({ send, consent }) {
    useSupportMessageTool(send, consent);
    return null;
}

describe('useSupportMessageTool', () => {
    it('reports unsupported and stays safe without WebMCP', () => {
        const { send } = createSender();
        const { result } = renderHook(() => useSupportMessageTool(send, approveConsent()));

        expect(result.current).toEqual({ status: 'unsupported', errorName: null });
    });

    it('registers one mutating tool with the verified shape', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);
        const { send } = createSender();

        const { result } = renderHook(() => useSupportMessageTool(send, approveConsent()));

        await waitFor(() => expect(result.current.status).toBe('registered'));
        const tool = modelContext.tools.get('sendSupportMessage').tool;
        expect(tool.annotations).toEqual({ readOnlyHint: false, consequentialHint: true });
        expect(tool.inputSchema.required).toEqual(['roomId', 'message']);
        expect(modelContext.registerTool.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    });

    it('unregisters on unmount', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);
        const { send } = createSender();

        const { unmount } = render(<Probe send={send} consent={approveConsent()} />);
        await waitFor(() => expect(modelContext.tools.size).toBe(1));

        unmount();
        expect(modelContext.tools.size).toBe(0);
    });

    it('leaves exactly one registration under Strict Mode', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);
        const { send } = createSender();

        render(
            <StrictMode>
                <Probe send={send} consent={approveConsent()} />
            </StrictMode>,
        );

        await waitFor(() => expect(modelContext.tools.size).toBe(1));
        expect(modelContext.registerTool).toHaveBeenCalledTimes(2);
    });

    it('re-registers cleanly after remounting', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);
        const { send } = createSender();

        const first = render(<Probe send={send} consent={approveConsent()} />);
        await waitFor(() => expect(modelContext.tools.size).toBe(1));
        first.unmount();

        render(<Probe send={send} consent={approveConsent()} />);
        await waitFor(() => expect(modelContext.tools.size).toBe(1));
    });

    it('reports a registration error by name only', async () => {
        installModelContext({
            registerTool: vi.fn(() => Promise.reject(new DOMException('secret detail', 'InvalidStateError'))),
        });
        const { send } = createSender();

        const { result } = renderHook(() => useSupportMessageTool(send, approveConsent()));

        await waitFor(() => expect(result.current).toEqual({ status: 'error', errorName: 'InvalidStateError' }));
    });

    it('agent execution goes through the consent gate and the latest callbacks', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);
        const { send, transport } = createSender();
        const rejecting = vi.fn(async () => ({ approved: false }));
        const approving = approveConsent();

        const { rerender } = render(<Probe send={send} consent={rejecting} />);
        await waitFor(() => expect(modelContext.tools.size).toBe(1));
        const tool = modelContext.tools.get('sendSupportMessage').tool;

        const denied = await tool.execute({ roomId: 'support', message: 'Hi' }, {});
        expect(denied.status).toBe('cancelled');
        expect(transport).not.toHaveBeenCalled();

        rerender(<Probe send={send} consent={approving} />);
        const approved = await tool.execute({ roomId: 'support', message: 'Hi' }, {});
        expect(approved).toEqual({ status: 'sent', messageId: 'mock-1', transport: 'mock' });
        expect(approving).toHaveBeenCalledTimes(1);
        expect(transport).toHaveBeenCalledTimes(1);
    });

    it('cancels a pending approval when the component unmounts', async () => {
        const modelContext = createMockModelContext();
        installModelContext(modelContext);
        const { send, transport } = createSender();
        let resolveConsent;
        const pendingConsent = vi.fn(
            (request) => new Promise((resolve) => {
                resolveConsent = () => resolve({ approved: true, requestId: request.requestId });
            }),
        );

        const { unmount } = render(<Probe send={send} consent={pendingConsent} />);
        await waitFor(() => expect(modelContext.tools.size).toBe(1));
        const tool = modelContext.tools.get('sendSupportMessage').tool;

        const execution = tool.execute({ roomId: 'support', message: 'Hi' }, {});
        await waitFor(() => expect(pendingConsent).toHaveBeenCalled());
        unmount();
        await act(async () => resolveConsent());

        expect((await execution).status).toBe('cancelled');
        expect(transport).not.toHaveBeenCalled();
    });
});

describe('withUserInteraction', () => {
    it('runs the page dialog inside client.requestUserInteraction when provided', async () => {
        const dialog = vi.fn(async () => ({ approved: false }));
        const client = { requestUserInteraction: vi.fn((callback) => callback()) };

        await withUserInteraction(client, dialog)({ requestId: 'r' }, {});

        expect(client.requestUserInteraction).toHaveBeenCalledTimes(1);
        expect(dialog).toHaveBeenCalledTimes(1);
    });

    it('falls back to the page dialog when the client has no requestUserInteraction', () => {
        const dialog = vi.fn();

        expect(withUserInteraction({}, dialog)).toBe(dialog);
    });
});
