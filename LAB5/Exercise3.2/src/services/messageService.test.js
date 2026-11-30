import { describe, expect, it, vi } from 'vitest';
import { createSendSupportMessage } from '../tools/sendSupportMessage';
import { createMockTransport, MOCK_TRANSPORT_LABEL } from './messageService';

const fixedNow = () => new Date('2026-12-01T08:00:00.000Z');
const request = Object.freeze({ requestId: 'req-1', roomId: 'support', message: 'Hello' });

describe('createMockTransport', () => {
    it('is explicitly labelled as a mock', () => {
        const transport = createMockTransport({ delayMs: 0 });

        expect(transport.kind).toBe('mock');
        expect(transport.label).toBe(MOCK_TRANSPORT_LABEL);
        expect(transport.label).toMatch(/not sent to any server/);
    });

    it('stores an approved request and returns the record', async () => {
        const transport = createMockTransport({ delayMs: 0, now: fixedNow });

        const record = await transport.send(request);

        expect(record).toEqual({
            id: 'mock-1',
            requestId: 'req-1',
            roomId: 'support',
            message: 'Hello',
            sentAt: '2026-12-01T08:00:00.000Z',
            transport: 'mock',
        });
        expect(transport.getSnapshot()).toEqual([record]);
    });

    it('does not create a duplicate for the same requestId', async () => {
        const transport = createMockTransport({ delayMs: 0 });

        const first = await transport.send(request);
        const second = await transport.send(request);

        expect(second).toBe(first);
        expect(transport.getSnapshot()).toHaveLength(1);
    });

    it('simulates one failure without storing anything', async () => {
        const transport = createMockTransport({ delayMs: 0 });
        transport.simulateFailureOnce();

        await expect(transport.send(request)).rejects.toThrow(/Simulated network failure/);
        expect(transport.getSnapshot()).toHaveLength(0);

        await transport.send(request);
        expect(transport.getSnapshot()).toHaveLength(1);
    });

    it('stores nothing when aborted before the write', async () => {
        const transport = createMockTransport({ delayMs: 50 });
        const controller = new AbortController();

        const pending = transport.send(request, { signal: controller.signal });
        controller.abort();

        await expect(pending).rejects.toThrow();
        expect(transport.getSnapshot()).toHaveLength(0);
    });

    it('notifies subscribers and keeps a stable snapshot between changes', async () => {
        const transport = createMockTransport({ delayMs: 0 });
        const listener = vi.fn();
        const unsubscribe = transport.subscribe(listener);
        const before = transport.getSnapshot();

        expect(transport.getSnapshot()).toBe(before);

        await transport.send(request);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(transport.getSnapshot()).not.toBe(before);

        unsubscribe();
        await transport.send({ ...request, requestId: 'req-2' });
        expect(listener).toHaveBeenCalledTimes(1);
    });
});

describe('consent gate with the mock transport', () => {
    it('writes nothing when the user rejects', async () => {
        const transport = createMockTransport({ delayMs: 0 });
        const execute = createSendSupportMessage({
            requestConsent: async () => ({ approved: false }),
            transport: transport.send,
        });

        const result = await execute({ roomId: 'support', message: 'Hello' });

        expect(result.status).toBe('cancelled');
        expect(transport.getSnapshot()).toHaveLength(0);
    });

    it('writes exactly one record when the user approves', async () => {
        const transport = createMockTransport({ delayMs: 0 });
        const execute = createSendSupportMessage({
            requestConsent: async (shown) => ({ approved: true, requestId: shown.requestId }),
            transport: transport.send,
        });

        const result = await execute({ roomId: 'support', message: 'Hello' });

        expect(result.status).toBe('sent');
        expect(result.result.transport).toBe('mock');
        expect(transport.getSnapshot()).toHaveLength(1);
    });

    it('reports a failed write and stores nothing', async () => {
        const transport = createMockTransport({ delayMs: 0 });
        transport.simulateFailureOnce();
        const execute = createSendSupportMessage({
            requestConsent: async (shown) => ({ approved: true, requestId: shown.requestId }),
            transport: transport.send,
        });

        const result = await execute({ roomId: 'support', message: 'Hello' });

        expect(result.status).toBe('failed');
        expect(transport.getSnapshot()).toHaveLength(0);
    });
});
