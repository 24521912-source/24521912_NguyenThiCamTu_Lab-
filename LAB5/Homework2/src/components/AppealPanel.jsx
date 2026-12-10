import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import './appeal.css';

export default function AppealPanel({
  reelId,
  workflow,
}) {
  const drafts =
    useSyncExternalStore(
      workflow.subscribe,
      workflow.getSnapshot,
      workflow.getSnapshot,
    );

  const [includeTelemetry, setIncludeTelemetry] =
    useState(true);

  const [eventIds, setEventIds] =
    useState('');

  const [pending, setPending] =
    useState(false);

  const [message, setMessage] =
    useState('');

  const [error, setError] =
    useState('');

  const controllerRef =
    useRef(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();

    if (controllerRef.current) {
      return;
    }

    const controller =
      new AbortController();

    controllerRef.current = controller;

    setPending(true);
    setMessage('');
    setError('');

    const timelineEventIds =
      eventIds.trim()
        ? eventIds
            .split(',')
            .map(
              (value) => value.trim(),
            )
        : [];

    try {
      const result =
        await workflow.requestFromHuman(
          {
            reelId,

            verifiedData: {
              includeTelemetry,
              timelineEventIds,
            },
          },
          {
            signal: controller.signal,
          },
        );

      if (controller.signal.aborted) {
        return;
      }

      if (result.status === 'staged') {
        setMessage(
          `Draft ${result.draft.id} was staged locally.`,
        );
      } else if (
        result.status === 'already-staged'
      ) {
        setMessage(
          'An identical draft is already staged.',
        );
      } else {
        setMessage(
          'Approval cancelled. No draft was staged.',
        );
      }
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(
          requestError.message ||
          'Unable to prepare the appeal draft.',
        );
      }
    } finally {
      controllerRef.current = null;

      if (!controller.signal.aborted) {
        setPending(false);
      }
    }
  }

  return (
    <section
      className="panel appeal-panel"
      aria-labelledby="appeal-title"
    >
      <h2 id="appeal-title">
        Community appeal draft
      </h2>

      <p className="muted">
        Selected evidence: {reelId}
      </p>

      <p className="warning-panel">
        Demonstration only. Drafts use synthetic
        evidence and are never published or sent.
      </p>

      <form onSubmit={handleSubmit}>
        <fieldset disabled={pending}>
          <legend>
            Evidence references
          </legend>

          <label className="appeal-checkbox">
            <input
              type="checkbox"
              checked={includeTelemetry}
              onChange={(event) =>
                setIncludeTelemetry(
                  event.target.checked,
                )
              }
            />

            Include telemetry observations
          </label>

          <label htmlFor="timeline-event-ids">
            Timeline event IDs
          </label>

          <input
            id="timeline-event-ids"
            className="appeal-input"
            type="text"
            value={eventIds}
            maxLength={1300}
            aria-describedby="event-id-help"
            placeholder="event-001"
            onChange={(event) =>
              setEventIds(
                event.target.value,
              )
            }
          />

          <p
            id="event-id-help"
            className="muted"
          >
            Optional. Separate multiple event IDs
            with commas. Only matched events
            can be included.
          </p>

          <button
            type="submit"
            className="appeal-submit"
            disabled={pending}
          >
            {pending
              ? 'Preparing draft...'
              : 'Review and stage draft'}
          </button>
        </fieldset>
      </form>

      {message && (
        <p
          role="status"
          className="appeal-message"
        >
          {message}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="error-state"
        >
          {error}
        </p>
      )}

      <div className="draft-list">
        <h3>
          Staged drafts ({drafts.length})
        </h3>

        {drafts.length === 0 ? (
          <p className="muted">
            No appeal drafts have been staged.
          </p>
        ) : (
          drafts.map((draft) => (
            <article
              key={draft.id}
              className="draft-card"
            >
              <h4>
                {draft.id} · {draft.reelId}
              </h4>

              <p className="muted">
                Local demonstration draft
              </p>

              <pre className="draft-text">
                {draft.text}
              </pre>
            </article>
          ))
        )}
      </div>
    </section>
  );
}