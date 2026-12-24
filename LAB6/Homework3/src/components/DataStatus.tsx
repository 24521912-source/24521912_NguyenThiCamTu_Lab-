import { plural } from '../lib/format.ts';

export type ConnectionStatus = 'loading' | 'connected' | 'disconnected' | 'error';

interface DataStatusProps {
  status: ConnectionStatus;
  isLive: boolean;
  rejectedCount: number;
  onRetry?: () => void;
}

const LIVE_MESSAGES: Record<ConnectionStatus, string> = {
  loading: 'Loading match data…',
  connected: 'Connected. Updates appear automatically.',
  disconnected: 'Connection lost. Showing the last data received while reconnecting.',
  error: 'Match data could not be loaded.',
};

export function DataStatus({ status, isLive, rejectedCount, onRetry }: DataStatusProps) {
  const message =
    status === 'connected' && !isLive ? 'Demo mode. Local sample data, no live connection.' : LIVE_MESSAGES[status];

  return (
    <div className="data-status" data-status={status}>
      <p role="status">{message}</p>
      {status === 'error' && onRetry && (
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
