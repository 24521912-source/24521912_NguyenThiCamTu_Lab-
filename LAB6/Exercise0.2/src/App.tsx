import { FeedList } from './features/feed/FeedList';
import { useSocialFeed } from './features/feed/useSocialFeed';
import { PostComposer } from './features/upload/PostComposer';

export default function App() {
  const { posts, status, error, addPost, retry } = useSocialFeed();

  return (
    <main className="app">
      <header className="app-header">
        <h1>Social Feed</h1>
      </header>

      <PostComposer onPosted={addPost} />
      <FeedList posts={posts} status={status} error={error} onRetry={retry} />
    </main>
  );
}
