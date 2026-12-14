import { useRef } from 'react';

import { POST_INSERTED_EVENT, POSTS_CHANNEL } from '../../services/realtime';
import type { RealtimeSetup } from '../../services/realtime';
import type { Post } from './post.schema';

interface RealtimePanelProps {
  realtime: RealtimeSetup;
}

let simulatedCount = 0;

function makeSimulatedPost(): Post {
  simulatedCount += 1;
  return {
    _id: `mock-event-${crypto.randomUUID()}`,
    authorUid: 'mock-event-user',
    username: 'mock_event_bot',
    caption: `Simulated realtime post #${simulatedCount}`,
    mediaUrl: `${window.location.origin}/api/media/seed-1`,
    createdAt: new Date().toISOString(),
  };
}

export function RealtimePanel({ realtime }: RealtimePanelProps) {
  const lastEvent = useRef<Post | null>(null);

  if (realtime.mode === 'invalid') {
    return (
      <p role="alert" className="realtime realtime--error">
        Live updates are disabled. {realtime.message}
      </p>
    );
  }

  if (realtime.mode === 'pusher') {
    return (
      <p className="realtime realtime--live">
        Live updates: Pusher channel “{POSTS_CHANNEL}”, event “{POST_INSERTED_EVENT}”.
      </p>
    );
  }

  const { hub } = realtime;
  const emit = (payload: unknown) => hub.emit(POSTS_CHANNEL, POST_INSERTED_EVENT, payload);

  return (
    <section className="realtime realtime--mock" aria-labelledby="mock-realtime-heading">
      <h2 id="mock-realtime-heading" className="realtime__title">
        Mock mode
      </h2>
      <p>
        Pusher is not configured, so live updates use a local mock transport and posts come from the local mock
        API. Nothing here is a live Pusher connection.
      </p>
      <div className="realtime__actions">
        <button
          type="button"
          onClick={() => {
            lastEvent.current = makeSimulatedPost();
            emit(lastEvent.current);
          }}
        >
          Simulate incoming post
        </button>
        <button
          type="button"
          onClick={() => {
            if (lastEvent.current) emit(lastEvent.current);
          }}
        >
          Resend last event
        </button>
        <button type="button" onClick={() => emit({ _id: 42, caption: 'malformed payload' })}>
          Send malformed event
        </button>
      </div>
    </section>
  );
}
