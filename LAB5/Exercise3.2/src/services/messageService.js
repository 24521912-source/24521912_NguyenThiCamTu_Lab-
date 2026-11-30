/*
 * LOCAL DEMO ADAPTER (MOCK) - not a network integration.
 *
 * Approved support messages are kept in memory in this browser tab only.
 * Nothing is sent to a server, nothing is persisted, and no authorization
 * or rate limiting is performed here.
 *
 * Why not the Exercise 2.2 API: POST /api/messages requires a Firebase ID
 * token (which would mean adding Firebase sign-in, i.e. rebuilding
 * Exercise 2.1) and the 2.2 server does not enable CORS for browser calls.
 * Exercise 2.2 is kept unchanged, so this exercise uses a labelled mock.
 */

export const TRANSPORT_KIND = 'mock';

export const MOCK_TRANSPORT_LABEL =
    'Local demo adapter (mock): messages stay in this browser tab and are not sent to any server.';

function abortError(signal) {
    return signal?.reason ?? new DOMException('The operation was aborted.', 'AbortError');
}

function wait(ms, signal) {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(abortError(signal));
            return;
        }

        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);

        function onAbort() {
            clearTimeout(timer);
            reject(abortError(signal));
        }

        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

export function createMockTransport({ delayMs = 400, now = () => new Date() } = {}) {
    let snapshot = Object.freeze([]);
    let failNext = false;
    let counter = 0;
    const listeners = new Set();

    function publish(next) {
        snapshot = Object.freeze(next);
        listeners.forEach((listener) => listener());
    }

    async function send(request, { signal } = {}) {
        await wait(delayMs, signal);

        if (failNext) {
            failNext = false;
            throw new Error('Simulated network failure (mock).');
        }

        // Idempotent per requestId: a repeated call returns the stored record
        // instead of creating a duplicate message.
        const existing = snapshot.find((record) => record.requestId === request.requestId);

        if (existing) {
            return existing;
        }

        counter += 1;

        const record = Object.freeze({
            id: `mock-${counter}`,
            requestId: request.requestId,
            roomId: request.roomId,
            message: request.message,
            sentAt: now().toISOString(),
            transport: TRANSPORT_KIND,
        });

        publish([...snapshot, record]);

        return record;
    }

    return {
        kind: TRANSPORT_KIND,
        label: MOCK_TRANSPORT_LABEL,
        send,
        getSnapshot: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        simulateFailureOnce() {
            failNext = true;
        },
    };
}
