import { useEffect, useRef } from 'react';
import { Bot, Check, ShieldAlert, X } from 'lucide-react';
import styles from './ConsentDialog.module.css';

/**
 * In-page human confirmation for one specific request.
 * This is the application's own dialog, not a native browser WebMCP prompt.
 * Untrusted values are rendered as plain React text.
 */
export function ConsentDialog({ pending }) {
    const cancelRef = useRef(null);
    const approveRef = useRef(null);

    useEffect(() => {
        const previouslyFocused = document.activeElement;
        cancelRef.current?.focus();

        return () => {
            if (previouslyFocused instanceof HTMLElement) {
                previouslyFocused.focus();
            }
        };
    }, []);

    function handleKeyDown(event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            pending.reject();
            return;
        }

        if (event.key === 'Tab') {
            const focusables = [cancelRef.current, approveRef.current];
            const index = focusables.indexOf(document.activeElement);
            const next = event.shiftKey
                ? focusables[(index + focusables.length - 1) % focusables.length]
                : focusables[(index + 1) % focusables.length];

            event.preventDefault();
            next?.focus();
        }
    }

    const fromAgent = pending.source === 'agent';

    return (
        <div className={styles.backdrop}>
            <div
                className={styles.dialog}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="consent-title"
                aria-describedby="consent-description"
                onKeyDown={handleKeyDown}
            >
                <h2 id="consent-title" className={styles.title}>
                    {fromAgent ? <Bot aria-hidden="true" size={22} /> : <ShieldAlert aria-hidden="true" size={22} />}
                    {fromAgent ? 'An AI agent wants to send a message' : 'Confirm support message'}
                </h2>
                <p id="consent-description" className={styles.description}>
                    Nothing is sent unless you choose Approve and send. This is the page&apos;s own confirmation
                    dialog, not a native browser prompt.
                </p>

                <dl className={styles.details}>
                    <dt>Destination room</dt>
                    <dd className={styles.room}>{pending.request.roomId}</dd>
                    <dt>Message</dt>
                    <dd className={styles.message}>{pending.request.message}</dd>
                </dl>

                <div className={styles.actions}>
                    <button ref={cancelRef} type="button" className={styles.cancel} onClick={pending.reject}>
                        <X aria-hidden="true" size={18} />
                        Cancel
                    </button>
                    <button ref={approveRef} type="button" className={styles.approve} onClick={pending.approve}>
                        <Check aria-hidden="true" size={18} />
                        Approve and send
                    </button>
                </div>
            </div>
        </div>
    );
}
