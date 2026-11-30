import { validateSupportMessageInput } from './supportMessageSchema';

/*
 * Consent-gated execution for the state-mutating sendSupportMessage tool.
 *
 * Order is fixed in code, not in a description or llms.txt:
 *   validate -> reject overlap -> request consent -> check approval -> transport
 *
 * Dependencies are injected so consent and transport can be tested separately:
 * - requestConsent(request, { signal }) must resolve to
 *   { approved: true, requestId } for the exact request it was shown.
 *   Any other value, a rejection or an exception cancels the operation.
 * - transport(request, { signal }) performs the write and is called at most
 *   once per approved request. It is never retried automatically.
 *
 * Results are returned, not thrown, so callers (UI or WebMCP agent) always
 * receive a readable status.
 */

function createRequestId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }

    return `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function isApprovalFor(decision, request) {
    return (
        decision !== null
        && typeof decision === 'object'
        && decision.approved === true
        && decision.requestId === request.requestId
    );
}

function cancelled(request, reason) {
    return { ok: false, status: 'cancelled', requestId: request?.requestId ?? null, error: reason };
}

export function createSendSupportMessage({ requestConsent, transport, createId = createRequestId }) {
    let inFlight = false;

    // A per-call requestConsent lets the UI and a WebMCP agent share one
    // executor (and its overlap guard) while using their own consent wrapper.
    return async function sendSupportMessage(input, { signal, requestConsent: callConsent } = {}) {
        const consent = callConsent ?? requestConsent;
        const validation = validateSupportMessageInput(input);

        if (!validation.ok) {
            return { ok: false, status: 'invalid', requestId: null, error: validation.error };
        }

        if (inFlight) {
            return {
                ok: false,
                status: 'busy',
                requestId: null,
                error: 'Another support message is waiting for approval or being sent.',
            };
        }

        if (signal?.aborted) {
            return cancelled(null, 'The operation was aborted before approval was requested.');
        }

        if (typeof consent !== 'function') {
            return cancelled(null, 'Human approval is not available, so nothing was sent.');
        }

        inFlight = true;

        const request = Object.freeze({
            requestId: createId(),
            roomId: validation.value.roomId,
            message: validation.value.message,
        });

        try {
            let decision;

            try {
                decision = await consent(request, { signal });
            } catch {
                return cancelled(request, 'Approval could not be obtained, so nothing was sent.');
            }

            if (!isApprovalFor(decision, request)) {
                return cancelled(request, 'The user did not approve this message, so nothing was sent.');
            }

            if (signal?.aborted) {
                return cancelled(request, 'The operation was aborted after approval, so nothing was sent.');
            }

            try {
                const result = await transport(request, { signal });

                return { ok: true, status: 'sent', requestId: request.requestId, result };
            } catch (error) {
                return {
                    ok: false,
                    status: 'failed',
                    requestId: request.requestId,
                    error:
                        'Sending failed. The message may or may not have been delivered and was not retried automatically.'
                        + (error?.message ? ` (${error.message})` : ''),
                };
            }
        } finally {
            inFlight = false;
        }
    };
}
