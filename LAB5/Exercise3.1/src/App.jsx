import { useId, useState } from 'react';
import './App.css';
import { DATASET_NOTICE } from './data/evidenceClips';
import { useEvidenceMcp } from './hooks/useEvidenceMcp';
import { EVIDENCE_TOOL_NAME } from './mcp/evidenceTool';
import { queryClips } from './services/queryClips';

const STATUS_TEXT = {
    unsupported: {
        tone: 'neutral',
        label: 'Not available',
        message: 'WebMCP is not available in this browser. Manual search still works.',
    },
    registering: {
        tone: 'pending',
        label: 'Registering',
        message: `Registering ${EVIDENCE_TOOL_NAME} with document.modelContext...`,
    },
    registered: {
        tone: 'success',
        label: 'Registered',
        message: `${EVIDENCE_TOOL_NAME} is registered with document.modelContext.`,
    },
    error: {
        tone: 'error',
        label: 'Failed',
        message: 'WebMCP registration failed. Manual search still works.',
    },
};

function formatRecordedAt(isoString) {
    return `${isoString.slice(0, 10)} ${isoString.slice(11, 16)} UTC`;
}

function pluralizeClips(count) {
    return count === 1 ? '1 clip' : `${count} clips`;
}

function getSummary(submittedQuery, results) {
    if (submittedQuery === null) {
        return 'Enter a player name and press Search.';
    }

    const trimmed = submittedQuery.trim();

    if (trimmed === '') {
        return 'Please enter a player name to search.';
    }

    if (results.length === 0) {
        return `No clips found for "${trimmed}".`;
    }

    return `${pluralizeClips(results.length)} found for "${trimmed}".`;
}

function McpStatus({ status, errorName }) {
    const text = STATUS_TEXT[status];
    const message =
        status === 'error' && errorName
            ? `WebMCP registration failed (${errorName}). Manual search still works.`
            : text.message;

    return (
        <section
            className={`mcp-status mcp-status--${text.tone}`}
            role="status"
            aria-label="WebMCP status"
        >
            <span className="mcp-status__badge">{text.label}</span>
            <span>{message}</span>
        </section>
    );
}

function ClipCard({ clip }) {
    const { telemetry } = clip;
    const titleId = `${clip.id}-title`;

    return (
        <li className="clip-card">
            <article aria-labelledby={titleId}>
                <header className="clip-card__header">
                    <h3 id={titleId}>{clip.title}</h3>
                    <span className="clip-card__source">{clip.source}</span>
                </header>
                <dl className="clip-card__details">
                    <div>
                        <dt>Player</dt>
                        <dd>{clip.player}</dd>
                    </div>
                    <div>
                        <dt>Clip ID</dt>
                        <dd>{clip.id}</dd>
                    </div>
                    <div>
                        <dt>FPS</dt>
                        <dd>{clip.fps}</dd>
                    </div>
                    <div>
                        <dt>Map</dt>
                        <dd>{telemetry.map}</dd>
                    </div>
                    <div>
                        <dt>Round</dt>
                        <dd>{telemetry.round}</dd>
                    </div>
                    <div>
                        <dt>Avg frame time</dt>
                        <dd>{telemetry.avgFrameTimeMs} ms</dd>
                    </div>
                    <div>
                        <dt>Ping</dt>
                        <dd>{telemetry.pingMs} ms</dd>
                    </div>
                    <div>
                        <dt>Input latency</dt>
                        <dd>{telemetry.inputLatencyMs} ms</dd>
                    </div>
                    <div>
                        <dt>Recorded</dt>
                        <dd>
                            <time dateTime={clip.recordedAt}>
                                {formatRecordedAt(clip.recordedAt)}
                            </time>
                        </dd>
                    </div>
                </dl>
            </article>
        </li>
    );
}

function App() {
    const inputId = useId();
    const hintId = useId();
    const resultsHeadingId = useId();
    const [query, setQuery] = useState('');
    const [submittedQuery, setSubmittedQuery] = useState(null);
    const mcp = useEvidenceMcp();

    // Derived during render: no extra state or effect is needed.
    const results = submittedQuery === null ? [] : queryClips(submittedQuery);
    const summary = getSummary(submittedQuery, results);

    function handleSubmit(event) {
        event.preventDefault();
        setSubmittedQuery(query);
    }

    return (
        <div className="app">
            <header className="app__header">
                <h1>Evidence Clip Search</h1>
                <p className="app__notice">{DATASET_NOTICE}</p>
                <McpStatus status={mcp.status} errorName={mcp.errorName} />
            </header>

            <main>
                <form className="search-form" role="search" onSubmit={handleSubmit}>
                    <label htmlFor={inputId}>Player name</label>
                    <div className="search-form__row">
                        <input
                            id={inputId}
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            aria-describedby={hintId}
                            autoComplete="off"
                            maxLength={64}
                        />
                        <button type="submit">Search</button>
                    </div>
                    <p id={hintId} className="search-form__hint">
                        Partial and case-insensitive, for example &quot;nova&quot;.
                    </p>
                </form>

                <section className="results" aria-labelledby={resultsHeadingId}>
                    <h2 id={resultsHeadingId}>Search results</h2>
                    <p
                        className="results__summary"
                        aria-live="polite"
                        data-testid="search-summary"
                    >
                        {summary}
                    </p>
                    {results.length > 0 && (
                        <ul className="results__list">
                            {results.map((clip) => (
                                <ClipCard key={clip.id} clip={clip} />
                            ))}
                        </ul>
                    )}
                </section>
            </main>
        </div>
    );
}

export default App;
