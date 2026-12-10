export default function EvidenceLibrary({
  items,
  pagination,
  selectedId,
  onSelect,
  onPageChange,
}) {
  return (
    <aside
      className="panel evidence-library"
      aria-labelledby="library-title"
    >
      <div className="panel-heading">
        <h2 id="library-title">
          Evidence library
        </h2>

        <span className="muted">
          {pagination.total} records
        </span>
      </div>

      {items.length === 0 ? (
        <p role="status" className="empty-state">
          No evidence is available on this page.
        </p>
      ) : (
        <ul className="evidence-list">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`evidence-item ${
                  selectedId === item.id
                    ? 'is-selected'
                    : ''
                }`}
                aria-pressed={
                  selectedId === item.id
                }
                onClick={() =>
                  onSelect(item.id)
                }
              >
                <span className="reel-id">
                  {item.id}
                </span>

                <span className="reel-title">
                  {item.title}
                </span>

                <span className="reel-meta">
                  {item.telemetryAvailable
                    ? 'Telemetry available'
                    : 'No telemetry'}
                </span>

                <span className="reel-meta">
                  {item.timelineSummary.banLogCount}
                  {' ban-log · '}
                  {item.timelineSummary.handcamCount}
                  {' handcam'}
                </span>

                <span className="source-label">
                  {item.provenance.kind}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <nav
        className="pagination"
        aria-label="Evidence pagination"
      >
        <button
          type="button"
          className="secondary-button"
          disabled={!pagination.hasPrevious}
          onClick={() =>
            onPageChange(pagination.page - 1)
          }
        >
          Previous
        </button>

        <span className="page-indicator">
          Page {pagination.page}
          {' of '}
          {Math.max(
            1,
            pagination.totalPages,
          )}
        </span>

        <button
          type="button"
          className="secondary-button"
          disabled={!pagination.hasNext}
          onClick={() =>
            onPageChange(pagination.page + 1)
          }
        >
          Next
        </button>
      </nav>
    </aside>
  );
}