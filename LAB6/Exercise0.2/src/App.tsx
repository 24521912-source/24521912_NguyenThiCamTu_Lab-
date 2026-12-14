import { FeedList } from './features/feed/FeedList';
import { RealtimePanel } from './features/feed/RealtimePanel';
import { useSocialFeed } from './features/feed/useSocialFeed';
import { PostComposer } from './features/upload/PostComposer';
import type { RealtimeSetup } from './services/realtime';

interface AppProps {
  /** Created once at startup so the connection factory is a stable reference. */
  realtime: RealtimeSetup;
}

export default function App({ realtime }: AppProps) {
  const { posts, status, error, addPost, retry } = useSocialFeed({
    connectRealtime: realtime.mode === 'invalid' ? null : realtime.connect,
  });

  return (
    <main className="app">
      <header className="app-header">
        <h1>Social Feed</h1>
      </header>

      <RealtimePanel realtime={realtime} />
      <PostComposer onPosted={addPost} />
      <FeedList posts={posts} status={status} error={error} onRetry={retry} />
    </main>
  );
}
