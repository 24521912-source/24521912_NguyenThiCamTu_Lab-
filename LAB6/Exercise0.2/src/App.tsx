import { FeedList } from './features/feed/FeedList';
import { useSocialFeed } from './features/feed/useSocialFeed';

export default function App() {
  const { posts, status, error, retry } = useSocialFeed();

  return (
    <main className="app">
      <header className="app-header">
        <h1>Social Feed</h1>
      </header>

      <FeedList posts={posts} status={status} error={error} onRetry={retry} />
    </main>
  );
}
