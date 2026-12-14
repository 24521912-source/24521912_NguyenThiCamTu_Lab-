import { PostCard } from './PostCard';
import type { Post } from './post.schema';
import type { FeedStatus } from './useSocialFeed';

interface FeedListProps {
  posts: Post[];
  status: FeedStatus;
  error: string | null;
  onRetry: () => void;
}

export function FeedList({ posts, status, error, onRetry }: FeedListProps) {
  return (
    <section className="feed" aria-labelledby="feed-heading">
      <h2 id="feed-heading" className="section-title">
        Latest posts
      </h2>

      {status === 'loading' && posts.length === 0 && (
        <p role="status" className="feed__notice">
          Loading posts…
        </p>
      )}

      {status === 'error' && (
        <div role="alert" className="feed__notice feed__notice--error">
          <p>{error ?? 'Failed to load posts.'}</p>
          <button type="button" onClick={onRetry}>
            Retry loading posts
          </button>
        </div>
      )}

      {status === 'ready' && posts.length === 0 && <p className="feed__notice">No posts yet.</p>}

      {posts.length > 0 && (
        <ul className="feed__list" aria-label="Posts">
          {posts.map((post) => (
            <li key={post._id}>
              <PostCard post={post} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
