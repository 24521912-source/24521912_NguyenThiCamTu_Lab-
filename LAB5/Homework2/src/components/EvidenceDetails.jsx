import {
  useCallback,
} from 'react';

import {
  fetchTelemetry,
  fetchTimeline,
} from '../services/evidenceApi.js';

import {
  useResource,
} from '../hooks/useResource.js';

function formatMeasurement(value, unit) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value)
  ) {
    return 'Unavailable';
  }

  return `${value}${unit ? ` ${unit}` : ''}`;
}

export function ResourceError({
  error,
  onRetry,
  label,
}) {
  return (
    <div className="error-state">
      <div role="alert">
        <p>
          <strong>
            Unable to load {label}.
          </strong>
        </p>

        <p>{error.message}</p>

        {error.status === 429 &&
          error.retryAfterSeconds !== null && (
            <p>
              Try again in approximately{' '}
              {error.retryAfterSeconds} seconds.
            </p>
          )}
      </div>

      <button
        type="button"
        className="secondary-button"
        onClick={onRetry}
      >
        Retry {label}
      </button>
    </div>
  );
}

function Limitations({ items }) {
  if (
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return null;
  }

  return (
    <div className="limitations">
      <h4>Limitations</h4>

      <ul>
        {items.map((item, index) => (
          <li key={`${index}-${item}`}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function MetricCard({
  label,
  value,
  unit,
}) {
  return (
    <div className="metric-card">
      <dt className="metric-label">
        {label}
      </dt>

      <dd className="metric-value">
        {formatMeasurement(value, unit)}
      </dd>
    </div>
  );
}

function TelemetrySection({ resource }) {
  return (
    <section
      className="detail-section"
      aria-labelledby="telemetry-title"
      aria-busy={
        resource.status === 'loading'
      }
    >
      <h3 id="telemetry-title">
        Telemetry
      </h3>

      {resource.status === 'loading' && (
        <p role="status">
          Loading telemetry...
        </p>
      )}

      {resource.status === 'error' && (
        <ResourceError
          label="telemetry"
          error={resource.error}
          onRetry={resource.retry}
        />
      )}

      {resource.status === 'success' && (
        <TelemetryContent
          data={resource.data}
        />
      )}
    </section>
  );
}

function TelemetryContent({ data }) {
  const telemetry = data.telemetry;

  if (telemetry === null) {
    return (
      <>
        <p className="empty-state">
          Telemetry is unavailable for
          this evidence.
        </p>

        <Limitations
          items={data.limitations}
        />
      </>
    );
  }

  return (
    <>
      <dl className="metrics-grid">
        <MetricCard
          label="FPS stability"
          value={data.fpsStabilityPercent}
          unit="%"
        />

        <MetricCard
          label="Target FPS"
          value={telemetry.targetFps}
          unit="fps"
        />

        <MetricCard
          label="Vertical recoil angle"
          value={
            telemetry.verticalRecoilAngleDegrees
          }
          unit="°"
        />

        <MetricCard
          label="Desynchronization"
          value={
            telemetry.desyncMilliseconds
          }
          unit="ms"
        />
      </dl>

      <div className="frame-samples">
        <h4>Frame delta samples</h4>

        {Array.isArray(
          telemetry.frameDeltaMilliseconds,
        ) &&
        telemetry.frameDeltaMilliseconds.length >
          0 ? (
          <ul className="sample-list">
            {telemetry.frameDeltaMilliseconds
              .map((value, index) => (
                <li key={index}>
                  {formatMeasurement(
                    value,
                    'ms',
                  )}
                </li>
              ))}
          </ul>
        ) : (
          <p className="muted">
            No frame delta samples available.
          </p>
        )}

        <p className="muted">
          Stability tolerance:{' '}
          {formatMeasurement(
            data.fpsStabilityToleranceMilliseconds,
            'ms',
          )}
        </p>
      </div>

      <Limitations
        items={data.limitations}
      />
    </>
  );
}

function TimelineGroup({
  title,
  records,
  emptyMessage,
}) {
  return (
    <div className="timeline-group">
      <h4>{title}</h4>

      {records.length === 0 ? (
        <p className="empty-state">
          {emptyMessage}
        </p>
      ) : (
        <ul className="timeline-list">
          {records.map((record) => (
            <li key={record.eventId}>
              <div className="timeline-event">
                <strong>
                  {record.eventId}
                </strong>

                <time
                  dateTime={
                    record.timestamp
                  }
                >
                  {record.timestamp}
                </time>

                <p>
                  {record.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TimelineSection({ resource }) {
  return (
    <section
      className="detail-section"
      aria-labelledby="timeline-title"
      aria-busy={
        resource.status === 'loading'
      }
    >
      <h3 id="timeline-title">
        Timeline records
      </h3>

      {resource.status === 'loading' && (
        <p role="status">
          Loading timeline...
        </p>
      )}

      {resource.status === 'error' && (
        <ResourceError
          label="timeline"
          error={resource.error}
          onRetry={resource.retry}
        />
      )}

      {resource.status === 'success' && (
        <>
          <div className="timeline-grid">
            <TimelineGroup
              title="Ban-log records"
              records={
                resource.data.timeline.banLog
              }
              emptyMessage="No ban-log records available."
            />

            <TimelineGroup
              title="Handcam records"
              records={
                resource.data.timeline.handcam
              }
              emptyMessage="No handcam records available."
            />
          </div>

          <Limitations
            items={
              resource.data.limitations
            }
          />
        </>
      )}
    </section>
  );
}

export default function EvidenceDetails({
  evidence,
}) {
  const reelId = evidence.id;

  const loadTelemetry = useCallback(
    (signal) =>
      fetchTelemetry(reelId, {
        signal,
      }),
    [reelId],
  );

  const loadTimeline = useCallback(
    (signal) =>
      fetchTimeline(reelId, {
        signal,
      }),
    [reelId],
  );

  const telemetryResource =
    useResource(loadTelemetry);

  const timelineResource =
    useResource(loadTimeline);

  return (
    <article
      className="panel evidence-details"
      aria-labelledby="evidence-title"
    >
      <header className="detail-header">
        <p className="eyebrow">
          Selected evidence · {reelId}
        </p>

        <h2 id="evidence-title">
          {evidence.title}
        </h2>

        <p>
          {evidence.description}
        </p>

        <dl className="provenance-info">
          <div>
            <dt>Source type</dt>
            <dd>
              {evidence.provenance.kind}
            </dd>
          </div>

          <div>
            <dt>Source</dt>
            <dd>
              {evidence.provenance.source}
            </dd>
          </div>
        </dl>

        {evidence.provenance.kind ===
          'synthetic' && (
          <p className="warning-panel">
            Synthetic demonstration data.
            This evidence does not represent
            verified real-world measurements
            or official ban logs.
          </p>
        )}
      </header>

      <TelemetrySection
        resource={telemetryResource}
      />

      <TimelineSection
        resource={timelineResource}
      />
    </article>
  );
}