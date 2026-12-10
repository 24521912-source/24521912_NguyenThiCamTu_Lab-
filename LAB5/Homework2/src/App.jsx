import {
  useCallback,
  useState,
} from 'react';

import EvidenceLibrary
  from './components/EvidenceLibrary.jsx';

import EvidenceDetails, {
  ResourceError,
} from './components/EvidenceDetails.jsx';

import AppealPanel
  from './components/AppealPanel.jsx';

import ChatCopilot
  from './components/ChatCopilot.jsx';

import {
  fetchEvidencePage,
} from './services/evidenceApi.js';

import {
  useResource,
} from './hooks/useResource.js';

import {
  useWebMcp,
} from './hooks/useWebMcp.js';

import {
  createAppealWorkflow,
} from './state/appealWorkflow.js';

const PAGE_SIZE = 10;

function WebMcpStatus({
  registration,
}) {
  let message;

  switch (registration.status) {
    case 'registered':
      message =
        `WebMCP: ${registration.toolNames.length} tools registered (${registration.mode}).`;
      break;

    case 'unsupported':
      message =
        'WebMCP is unavailable in this browser. Manual evidence review remains available.';
      break;

    case 'error':
      message =
        'WebMCP registration failed. Manual evidence review remains available.';
      break;

    default:
      message =
        'Checking WebMCP availability...';
  }

  return (
    <div aria-live="polite">
      <p className="muted">
        {message}
      </p>

      {registration.status ===
        'registered' && (
          <p className="muted">
            Agent appeal requests require
            a compatible user interaction
            client. Registration alone does
            not confirm consent support.
          </p>
        )}
    </div>
  );
}

function EvidenceWorkspace({
  page,
  onPageChange,
  appealWorkflow,
}) {
  const [selectedId, setSelectedId] =
    useState(null);

  const loadEvidence = useCallback(
    (signal) =>
      fetchEvidencePage({
        page,
        limit: PAGE_SIZE,
        signal,
      }),
    [page],
  );

  const resource =
    useResource(loadEvidence);

  if (resource.status === 'loading') {
    return (
      <section
        className="panel workspace-state"
        aria-busy="true"
      >
        <p role="status">
          Loading evidence library...
        </p>
      </section>
    );
  }

  if (resource.status === 'error') {
    return (
      <section className="panel workspace-state">
        <ResourceError
          error={resource.error}
          onRetry={resource.retry}
          label="evidence library"
        />

        {page > 1 && (
          <button
            type="button"
            className="secondary-button"
            onClick={() =>
              onPageChange(page - 1)
            }
          >
            Previous page
          </button>
        )}
      </section>
    );
  }

  const {
    items,
    pagination,
  } = resource.data;

  const selectedEvidence =
    items.find(
      (item) => item.id === selectedId,
    ) ??
    items[0] ??
    null;

  return (
    <div className="workspace-grid">
      <EvidenceLibrary
        items={items}
        pagination={pagination}
        selectedId={selectedEvidence?.id}
        onSelect={setSelectedId}
        onPageChange={onPageChange}
      />

      {selectedEvidence ? (
        <div style={{ minWidth: 0 }}>
          <EvidenceDetails
            key={`details-${selectedEvidence.id}`}
            evidence={selectedEvidence}
          />

          <AppealPanel
            key={`appeal-${selectedEvidence.id}`}
            reelId={selectedEvidence.id}
            workflow={appealWorkflow}
          />
        </div>
      ) : (
        <section
          className="panel workspace-state"
          aria-labelledby="empty-title"
        >
          <h2 id="empty-title">
            No evidence selected
          </h2>

          <p>
            Select an available evidence
            record to review its details.
          </p>
        </section>
      )}
    </div>
  );
}

export default function App() {
  const [page, setPage] =
    useState(1);

  const [appealWorkflow] = useState(
    () => createAppealWorkflow(),
  );

  const registration =
    useWebMcp(appealWorkflow);

  return (
    <main className="app-shell">
      <header className="app-header">
        <p className="eyebrow">
          Lab 5 · Homework 2
        </p>

        <h1>
          Evidence &amp; Chat Copilot
        </h1>

        <p className="description">
          Review evidence, inspect telemetry,
          and explore source timeline records.
        </p>

        <p className="workspace-label">
          Evidence review workspace
        </p>

        <WebMcpStatus
          registration={registration}
        />
      </header>

      <EvidenceWorkspace
        key={page}
        page={page}
        onPageChange={setPage}
        appealWorkflow={appealWorkflow}
      />

      <ChatCopilot
        workflow={appealWorkflow}
      />

      <footer className="app-footer">
        Evidence observations do not establish
        guilt or innocence.
      </footer>
    </main>
  );
}