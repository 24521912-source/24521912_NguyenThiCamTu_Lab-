import type { MutationState } from '../../shared/mutation.schema.ts';
import type { Operation } from '../offline/queue.schema.ts';
import type { FeedItem } from '../state/selectors.ts';

const LABELS: Record<MutationState, string> = {
  pending: 'Pending Sync',
  confirmed: 'Posted',
  retryable: 'Pending Sync',
  failed: 'Not posted',
};

const timeFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

interface PostCardProps {
  item: FeedItem;
  onRetry: (operation: Operation) => void;
  onDismiss: (operation: Operation) => void;
}

export function PostCard({ item, onRetry, onDismiss }: PostCardProps) {
  const operation = 'operation' in item ? item.operation : null;
  const { content, createdAt } = 'post' in item ? item.post : { ...item.operation.payload, ...item.operation };

  return (
    <article className="post" data-state={item.state} aria-label={`${LABELS[item.state]}: ${content}`}>
      <p className="post-content">{content}</p>
      <footer>
        <span className="state">{LABELS[item.state]}</span>
        <time dateTime={createdAt}>{timeFormat.format(new Date(createdAt))}</time>
      </footer>
      {operation?.lastError && operation.state !== 'pending' && <p className="error">{operation.lastError}</p>}
      {operation?.state === 'retryable' && (
        <button type="button" onClick={() => onRetry(operation)}>
          Retry now
        </button>
      )}
      {operation?.state === 'failed' && (
        <button type="button" onClick={() => onDismiss(operation)}>
          Dismiss
        </button>
      )}
    </article>
  );
}
