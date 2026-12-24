/** Always rendered, so that screen readers announce every change of the live region. */
export function PendingSyncBadge({ count }: { count: number }) {
  return (
    <p role="status" className="sync-badge" data-waiting={count > 0}>
      {count > 0 ? `Pending Sync: ${count} ${count === 1 ? 'post' : 'posts'}` : 'Everything is synced'}
    </p>
  );
}
