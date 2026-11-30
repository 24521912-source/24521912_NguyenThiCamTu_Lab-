import { useCallback, useState } from 'react';

/**
 * Turns the page's confirmation dialog into a requestConsent function.
 *
 * requestConsent(request, { signal, source }) resolves with the user's
 * decision for that exact request:
 * - Approve -> { approved: true, requestId }
 * - Cancel  -> { approved: false }
 * - Abort / dismissal -> undefined (treated as cancellation by the gate)
 */
export function useConsentRequest() {
    const [pending, setPending] = useState(null);

    const requestConsent = useCallback(
        (request, { signal, source = 'user' } = {}) => new Promise((resolve) => {
            if (signal?.aborted) {
                resolve(undefined);
                return;
            }

            const entry = { request, source, settled: false };

            function onAbort() {
                entry.settle(undefined);
            }

            entry.settle = (decision) => {
                if (entry.settled) {
                    return;
                }

                entry.settled = true;
                signal?.removeEventListener('abort', onAbort);
                setPending((current) => (current === entry ? null : current));
                resolve(decision);
            };

            entry.approve = () => entry.settle({ approved: true, requestId: request.requestId });
            entry.reject = () => entry.settle({ approved: false });

            signal?.addEventListener('abort', onAbort, { once: true });
            setPending(entry);
        }),
        [],
    );

    return { pending, requestConsent };
}
