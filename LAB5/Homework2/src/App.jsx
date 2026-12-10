import {
  useCallback,
  useState,
} from 'react';

import EvidenceLibrary
  from './components/EvidenceLibrary.jsx';

import EvidenceDetails, {
  ResourceError,
} from './components/EvidenceDetails.jsx';

import {
  fetchEvidencePage,
} from './services/evidenceApi.js';

import {
  useResource,
} from './hooks/useResource.js';

const PAGE_SIZE = 10;

function EvidenceWorkspace({
  page,
  onPageChange,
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
        <EvidenceDetails
          key={selectedEvidence.id}
          evidence={selectedEvidence}
        />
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
  const [page, setPage] = useState(1);

  return (
    <main className="app-shell">
      <header className="app-header">
        <p className="eyebrow">
          Lab 5 · Homework 2
        </p>

        <h1>Evidence & Chat Copilot</h1>

        <p className="description">
          Review evidence, inspect telemetry,
          and explore source timeline records.
        </p>

        <p className="workspace-label">
          Evidence review workspace
        </p>
      </header>

      <EvidenceWorkspace
        key={page}
        page={page}
        onPageChange={setPage}
      />

      <footer className="app-footer">
        Evidence observations do not establish
        guilt or innocence.
      </footer>
    </main>
  );
}