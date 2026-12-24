import type { Connection } from '../lib/pusher.ts';
import { useLiveActions, useLiveStatus } from '../state/LiveProvider.tsx';

const MESSAGES: Record<Connection, string> = {
  off: 'Live updates are off. Reload the page to see changes.',
  connecting: 'Connecting to live updates…',
  live: 'Live. New posts and results appear on their own.',
  reconnecting: 'Connection lost. Showing the last data received while reconnecting.',
};

export function LiveStatusBar() {
  const { hasLoaded, error, connection } = useLiveStatus();
  const { retry } = useLiveActions();

  return (
    <div className="live-status" data-connection={error ? 'error' : connection}>
      <p role="status">{!hasLoaded && !error ? 'Loading…' : !error && MESSAGES[connection]}</p>
      {error && (
        <p role="alert">
          {hasLoaded ? 'The latest data could not be loaded.' : 'The data could not be loaded.'} {error}{' '}
          <button type="button" onClick={retry}>
            Try again
          </button>
        </p>
      )}
    </div>
  );
}
