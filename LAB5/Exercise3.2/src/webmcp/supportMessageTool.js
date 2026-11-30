import { supportMessageInputSchema } from '../tools/supportMessageSchema';

/*
 * WebMCP tool definition for the state-mutating sendSupportMessage tool.
 *
 * API surface follows the WebMCP draft (29 November 2026) as verified in
 * Exercise 3.1: registerTool(tool, { signal }), execute(input, { signal }),
 * annotations { readOnlyHint, consequentialHint }.
 *
 * The current draft defines no requestUserInteraction method. Consent is
 * therefore collected by the page's own confirmation dialog. If a client
 * object does provide requestUserInteraction (the lecture's contract), the
 * dialog is run inside it. The consent gate itself lives in
 * createSendSupportMessage and is never skipped.
 */

export const SUPPORT_TOOL_NAME = 'sendSupportMessage';

export function getModelContext() {
    if (typeof document === 'undefined') {
        return null;
    }

    const modelContext = document.modelContext;

    if (!modelContext || typeof modelContext.registerTool !== 'function') {
        return null;
    }

    return modelContext;
}

export function withUserInteraction(client, requestConsent) {
    if (typeof client?.requestUserInteraction !== 'function') {
        return requestConsent;
    }

    return (request, options) => client.requestUserInteraction(() => requestConsent(request, options));
}

// Only status information goes back to the agent, never internal errors.
export function toAgentResult(result) {
    if (result.ok) {
        return {
            status: 'sent',
            messageId: result.result?.id ?? null,
            transport: result.result?.transport ?? 'unknown',
        };
    }

    return { status: result.status, error: result.error };
}

export function createSupportMessageTool(execute) {
    return Object.freeze({
        name: SUPPORT_TOOL_NAME,
        title: 'Send support message',
        description:
            'Post a plain-text message to a support room. State-changing: the user must approve the exact room and '
            + 'message in the page before anything is sent; rejection or dismissal cancels. Sender identity and role '
            + 'are never taken from arguments. In this demo, messages go to a local mock adapter, not a server.',
        inputSchema: supportMessageInputSchema,
        annotations: Object.freeze({ readOnlyHint: false, consequentialHint: true }),
        execute,
    });
}
