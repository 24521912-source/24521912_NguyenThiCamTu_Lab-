import type { Post } from '@lab6-hw1/contracts';

import type { FeedStatus } from '../hooks/usePosts';
import { PostCard } from './PostCard';

interface PostFeedProps {
  posts: Post[];
  status: FeedStatus;
  onRetry: () => void;
}

export function PostFeed({ posts, status, onRetry }: PostFeedProps) {
  return (
    <section className="feed" aria-labelledby="feed-title" aria-busy={status.kind === 'loading'}>
      <div className="section-head">
        <h2 id="feed-title">Latest evidence</h2>
      </div>
      <p className="hint">
        Posts are not fact-checked. Like and Verify are personal marks that stay in this tab until you reload.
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

      {status.kind === 'ready' && posts.length === 0 && (
        <p className="notice">No posts yet. Sign in and submit the first one.</p>
      )}

      <ul className="feed__list" aria-label="Posts">
        {posts.map((post) => (
          <li key={post._id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
    </section>
  );
}
