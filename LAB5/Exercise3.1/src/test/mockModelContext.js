import { vi } from 'vitest';

/*
 * TEST MOCK ONLY — not a native WebMCP implementation.
 *
 * Models the registry behaviour of document.modelContext described in the
 * WebMCP draft (29 November 2026) so the hook can be tested in jsdom:
 * - registerTool(tool, { signal }) returns a Promise.
 * - An already-aborted signal rejects with the signal's reason.
 * - A duplicate tool name rejects with an InvalidStateError DOMException.
 * - Aborting the signal removes only the registration it belongs to.
 *
 * Passing these tests is NOT evidence of native browser integration.
 */
export function createMockModelContext() {
    const tools = new Map();

    const registerTool = vi.fn((tool, options = {}) => {
        const { signal } = options;

        if (signal?.aborted) {
            return Promise.reject(signal.reason);
        }

        if (tools.has(tool.name)) {
            return Promise.reject(
                new DOMException(`Tool "${tool.name}" is already registered.`, 'InvalidStateError'),
            );
        }

        const entry = { tool, signal };
        tools.set(tool.name, entry);

        signal?.addEventListener(
            'abort',
            () => {
                if (tools.get(tool.name) === entry) {
                    tools.delete(tool.name);
                }
            },
            { once: true },
        );

        return Promise.resolve();
    });

    return { tools, registerTool };
}

export function installModelContext(modelContext) {
    Object.defineProperty(document, 'modelContext', {
        configurable: true,
        writable: true,
        value: modelContext,
    });
}

export function removeModelContext() {
    delete document.modelContext;
}
