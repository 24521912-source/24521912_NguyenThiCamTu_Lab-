import { useCallback, useState, useSyncExternalStore } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, MessageSquare, Send, XCircle } from 'lucide-react';
import { ConsentDialog } from './components/ConsentDialog';
import { useConsentRequest } from './hooks/useConsentRequest';
import { useSupportMessageTool } from './hooks/useSupportMessageTool';
import { createMockTransport } from './services/messageService';
import { MAX_MESSAGE_LENGTH } from './tools/supportMessageSchema';
import { createSendSupportMessage } from './tools/sendSupportMessage';
import styles from './App.module.css';

const OUTCOMES = {
    pending: { icon: Loader2, tone: 'info', text: 'Waiting for your approval. Nothing has been sent.' },
    sent: { icon: CheckCircle2, tone: 'success', text: 'Approved and stored by the local mock adapter (not a server).' },
    cancelled: { icon: XCircle, tone: 'warning', text: 'Cancelled. Nothing was sent.' },
    failed: { icon: AlertTriangle, tone: 'danger' },
    invalid: { icon: AlertTriangle, tone: 'danger' },
    busy: { icon: Info, tone: 'warning' },
};

const WEBMCP_LABELS = {
    unsupported: 'WebMCP not available in this browser. The form below still works.',
    registering: 'Registering the sendSupportMessage WebMCP tool...',
    registered: 'sendSupportMessage is registered with native WebMCP (document.modelContext).',
    error: 'WebMCP registration failed',
};

export default function App({ transport: providedTransport }) {
    const [transport] = useState(() => providedTransport ?? createMockTransport());
    const [sendSupportMessage] = useState(() => createSendSupportMessage({ transport: transport.send }));
    const messages = useSyncExternalStore(transport.subscribe, transport.getSnapshot);
    const { pending, requestConsent } = useConsentRequest();

    const agentConsent = useCallback(
        (request, options) => requestConsent(request, { ...options, source: 'agent' }),
        [requestConsent],
    );
    const webmcp = useSupportMessageTool(sendSupportMessage, agentConsent);

    const [roomId, setRoomId] = useState('support');
    const [message, setMessage] = useState('');
    const [outcome, setOutcome] = useState(null);
    const [failNext, setFailNext] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();

        if (isPending) {
            return;
        }

        if (failNext) {
            transport.simulateFailureOnce();
            setFailNext(false);
        }

        setOutcome({ status: 'pending' });
        const result = await sendSupportMessage({ roomId, message }, { requestConsent });
        setOutcome(result);

        if (result.ok) {
            setMessage('');
        }
    }

    const isPending = outcome?.status === 'pending' || pending !== null;
    const view = outcome ? OUTCOMES[outcome.status] : null;
    const OutcomeIcon = view?.icon;
    const isError = outcome?.status === 'failed' || outcome?.status === 'invalid';

    return (
        <main className={styles.app}>
            <header className={styles.header}>
                <MessageSquare aria-hidden="true" size={28} />
                <h1 className={styles.title}>Support Message Console</h1>
            </header>
            <p className={styles.lead}>
                Send support messages after explicit human approval. AI agents can request the same action through
                the <code>sendSupportMessage</code> WebMCP tool and must also be approved here.
            </p>

            <p className={styles.badges}>
                <span className={styles.badge} data-status={webmcp.status}>
                    {WEBMCP_LABELS[webmcp.status]}
                    {webmcp.errorName ? ` (${webmcp.errorName})` : ''}
                </span>
                <span className={styles.badge} data-status="mock">
                    {transport.label}
                </span>
            </p>

            <form className={styles.form} onSubmit={handleSubmit} noValidate>
                <label className={styles.field}>
                    <span>Room ID</span>
                    <input
                        name="roomId"
                        value={roomId}
                        onChange={(event) => setRoomId(event.target.value)}
                        autoComplete="off"
                        aria-describedby="room-hint"
                    />
                    <small id="room-hint">1-64 letters, digits, underscores or hyphens.</small>
                </label>

                <label className={styles.field}>
                    <span>Message</span>
                    <textarea
                        name="message"
                        rows={4}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        aria-describedby="message-hint"
                    />
                    <small id="message-hint">
                        Plain text, up to {MAX_MESSAGE_LENGTH} characters.
                    </small>
                </label>

                <label className={styles.checkbox}>
                    <input
                        type="checkbox"
                        checked={failNext}
                        onChange={(event) => setFailNext(event.target.checked)}
                    />
                    Simulate a network failure on the next send (demo)
                </label>

                <button type="submit" className={styles.submit} aria-disabled={isPending}>
                    <Send aria-hidden="true" size={18} />
                    {isPending ? 'Waiting for approval...' : 'Review and send'}
                </button>
            </form>

            <div className={styles.outcome} role={isError ? 'alert' : 'status'} aria-live="polite">
                {view ? (
                    <p className={styles.outcomeText} data-tone={view.tone}>
                        <OutcomeIcon aria-hidden="true" size={18} />
                        {view.text ?? outcome.error}
                    </p>
                ) : null}
            </div>

            <section className={styles.history} aria-labelledby="history-title">
                <h2 id="history-title">Approved messages (local mock)</h2>
                {messages.length === 0 ? (
                    <p className={styles.empty}>No messages have been sent in this tab.</p>
                ) : (
                    <ul className={styles.list}>
                        {messages.map((record) => (
                            <li key={record.id} className={styles.item}>
                                <p className={styles.meta}>
                                    <span>room-{record.roomId}</span>
                                    <time dateTime={record.sentAt}>{new Date(record.sentAt).toLocaleTimeString()}</time>
                                </p>
                                <p className={styles.text}>{record.message}</p>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {pending ? <ConsentDialog key={pending.request.requestId} pending={pending} /> : null}
        </main>
    );
}
