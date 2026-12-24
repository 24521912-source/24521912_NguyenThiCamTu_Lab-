import type { LoadStatus } from '../hooks/usePosts.ts';
import type { Operation } from '../offline/queue.schema.ts';
import type { SyncStatus } from '../offline/replay.ts';
import type { PostState } from '../state/post.store.ts';
import { selectConfirmedCount, selectFeed, selectUnsyncedCount } from '../state/selectors.ts';
import { PendingSyncBadge } from './PendingSyncBadge.tsx';
import { PostCard } from './PostCard.tsx';

interface PostFeedProps {
  state: PostState;
  loadStatus: LoadStatus;
  syncStatus: SyncStatus;
  isLive: boolean;
  onReload: () => void;
  onRetry: () => void;
  onDismiss: (operation: Operation) => void;
}

export function PostFeed({
  state,
  loadStatus,
  syncStatus,
  isLive,
  onReload,
  onRetry,
  onDismiss,
}: PostFeedProps) {
  const items = selectFeed(state);

  return (
    <section aria-labelledby="feed-title">
      <header className="feed-header">
        <h2 id="feed-title">Your posts ({selectConfirmedCount(state)})</h2>
        <PendingSyncBadge count={selectUnsyncedCount(state)} status={syncStatus} onRetry={onRetry} />
      </header>
      <p className="hint">{isLive ? 'Live updates are on.' : 'Live updates are off.'}</p>

      {loadStatus.kind === 'loading' && <p>Loading posts…</p>}
      {loadStatus.kind === 'error' && (
        <div role="alert" className="error">
          <p>Posts could not be loaded. {loadStatus.message}</p>
          <button type="button" onClick={onReload}>
            Reload posts
          </button>
        </div>
      )}
      {loadStatus.kind === 'ready' && items.length === 0 && <p>Nothing here yet. Write your first post above.</p>}

      <ul className="feed">
        {items.map((item) => {
          // The request ID is shared by both forms, so a confirmed post keeps its card.
          const { clientRequestId } = 'post' in item ? item.post : item.operation;
          return (
            <li key={clientRequestId}>
              <PostCard item={item} onDismiss={onDismiss} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
