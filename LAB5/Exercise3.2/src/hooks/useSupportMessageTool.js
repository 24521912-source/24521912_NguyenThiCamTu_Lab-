import { useEffect, useRef, useState } from 'react';
import {
    createSupportMessageTool,
    getModelContext,
    toAgentResult,
    withUserInteraction,
} from '../webmcp/supportMessageTool';

function getInitialState() {
    return { status: getModelContext() ? 'registering' : 'unsupported', errorName: null };
}

function getErrorName(error) {
    return error !== null && typeof error === 'object' && typeof error.name === 'string' && error.name
        ? error.name
        : 'Error';
}

/**
 * Registers sendSupportMessage with document.modelContext while mounted.
 *
 * - One registration per effect run, owned by its AbortController; cleanup
 *   aborts it, which unregisters the tool and cancels any pending approval.
 *   Strict Mode's setup -> cleanup -> setup therefore leaves one registration.
 * - The tool calls the latest executor through a ref, avoiding stale closures
 *   without re-registering on every render.
 *
 * @param {(input: unknown, options: object) => Promise<object>} sendSupportMessage
 * @param {(request: object, options: object) => Promise<unknown>} requestConsent
 */
export function useSupportMessageTool(sendSupportMessage, requestConsent) {
    const latest = useRef({ sendSupportMessage, requestConsent });
    const [state, setState] = useState(getInitialState);

    useEffect(() => {
        latest.current = { sendSupportMessage, requestConsent };
    }, [sendSupportMessage, requestConsent]);

    useEffect(() => {
        const modelContext = getModelContext();

        if (!modelContext) {
            return undefined;
        }

        const controller = new AbortController();
        let isCurrent = true;

        const tool = createSupportMessageTool(async (input, client = {}) => {
            const signals = [controller.signal, client?.signal].filter((signal) => signal instanceof AbortSignal);
            const { sendSupportMessage: send, requestConsent: consent } = latest.current;

            const result = await send(input, {
                signal: AbortSignal.any(signals),
                requestConsent: withUserInteraction(client, consent),
            });

            return toAgentResult(result);
        });

        let registration;
        try {
            registration = Promise.resolve(modelContext.registerTool(tool, { signal: controller.signal }));
        } catch (error) {
            registration = Promise.reject(error);
        }

        registration.then(
            () => isCurrent && setState({ status: 'registered', errorName: null }),
            (error) => isCurrent && setState({ status: 'error', errorName: getErrorName(error) }),
        );

        return () => {
            isCurrent = false;
            controller.abort();
        };
    }, []);

    return state;
}
