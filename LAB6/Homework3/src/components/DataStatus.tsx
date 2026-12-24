import type { ConnectionStatus, TrackerSource } from '../data/realtimeRepository.ts';
import { plural } from '../lib/format.ts';

interface DataStatusProps {
  status: ConnectionStatus;
  kind: TrackerSource['kind'];
  hasLoaded: boolean;
  rejectedCount: number;
  onRetry: () => void;
}

const CONNECTED_MESSAGES: Record<TrackerSource['kind'], string> = {
  demo: 'Demo mode. Local sample data, no live connection.',
  emulator: 'Connected to a local test database. Updates appear automatically.',
  live: 'Connected. Updates appear automatically.',
};

function describeStatus({ status, kind, hasLoaded }: DataStatusProps): string {
  switch (status) {
    case 'loading':
      return 'Loading match data…';
    case 'connected':
      return CONNECTED_MESSAGES[kind];
    case 'disconnected':
      return hasLoaded
        ? 'Connection lost. Showing the last data received while reconnecting.'
        : 'Cannot reach the match data service. Still trying to connect.';
    case 'error':
      return hasLoaded ? 'Updates stopped. Showing the last data received.' : 'Match data could not be loaded.';
  }
}

export function DataStatus(props: DataStatusProps) {
  const { status, rejectedCount, onRetry } = props;

  return (
    <div className="data-status" data-status={status}>
      <p role="status">{describeStatus(props)}</p>
      {status === 'error' && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
      {rejectedCount > 0 && (
        <p>{plural(rejectedCount, 'record was', 'records were')} ignored because the data was not valid.</p>
      )}
    </div>
  );
}
