import type { Post } from '@lab6-hw1/contracts';

import type { FeedStatus, PendingPost } from '../hooks/usePosts';
import { isRealtimeConfigured } from '../lib/pusher';
import { PostCard } from './PostCard';

interface PostFeedProps {
  posts: Post[];
  pending: PendingPost | null;
  status: FeedStatus;
  onRetry: () => void;
}

export function PostFeed({ posts, pending: submitted, status, onRetry }: PostFeedProps) {
  // The realtime event can deliver the saved post before the POST response does.
  const isSaved = posts.some((post) => submitted?.publicId && post.mediaUrl.includes(submitted.publicId));
  const pending = isSaved ? null : submitted;

  return (
    <section className="feed" aria-labelledby="feed-title" aria-busy={status.kind === 'loading'}>
      <div className="section-head">
        <h2 id="feed-title">Latest evidence</h2>
      </div>
      <p className="hint">
        Posts are not fact-checked. Like and Verify are personal marks that stay in this tab until you reload.
        {!isRealtimeConfigured() && ' Live updates are off, so reload the page to see new posts.'}
      </p>

      {status.kind === 'loading' && posts.length === 0 && (
        <p role="status" className="notice">
          Loading posts…
        </p>
      )}

      {status.kind === 'error' && (
        <div role="alert" className="notice notice--error">
          <p>The feed could not be loaded. {status.message}</p>
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      {status.kind === 'ready' && posts.length === 0 && !pending && (
        <p className="notice">No posts yet. Sign in and submit the first one.</p>
      )}

      <ul className="feed__list" aria-label="Posts">
        {pending && (
          <li key={pending.tempId}>
            <article className="card post post--pending" aria-labelledby="pending-title">
              <header>
                <h3 id="pending-title">Your post</h3>
                <span className="tag">Not published yet</span>
              </header>
              <img src={pending.previewUrl} alt={`Preview of your image: ${pending.caption}`} />
              <p className="post__caption">{pending.caption}</p>
            </article>
          </li>
        )}
        {posts.map((post) => (
          <li key={post._id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
    </section>
  );
}
