import type { SyncStatus } from '../offline/replay.ts';

const DETAILS: Record<SyncStatus, string> = {
  idle: '',
  syncing: 'Sending…',
  offline: 'You are offline. They will be sent when the connection returns.',
  waiting: 'The last attempt failed. Trying again soon.',
  stalled: 'Automatic retries have stopped. The posts are saved on this device.',
  auth: 'Your session has expired. Retry, or sign out and sign in again. The posts are saved on this device.',
};

interface PendingSyncBadgeProps {
  count: number;
  status: SyncStatus;
  onRetry: () => void;
}

export function PendingSyncBadge({ count, status, onRetry }: PendingSyncBadgeProps) {
  return (
    <div className="sync-badge" data-waiting={count > 0}>
      {/* Always rendered, so that screen readers announce every change of the live region. */}
      <p role="status">
        {count > 0
          ? `Pending Sync: ${count} ${count === 1 ? 'post' : 'posts'}. ${DETAILS[status]}`.trim()
          : 'Everything is synced'}
      </p>
      {count > 0 && status !== 'syncing' && (
        <button type="button" onClick={onRetry}>
          Retry now
        </button>
      )}
    </div>
  );
}
