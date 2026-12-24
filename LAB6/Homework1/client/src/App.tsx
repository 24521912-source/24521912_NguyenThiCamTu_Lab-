import { useAuth } from './auth/useAuth';
import { AuthForm } from './components/AuthForm';
import { Header } from './components/Header';
import { PostFeed } from './components/PostFeed';
import { StoriesCarousel } from './components/StoriesCarousel';
import { usePosts } from './hooks/usePosts';

export default function App() {
  const auth = useAuth();
  const { posts, status, retry } = usePosts();

  return (
    <>
      <Header auth={auth} />
      <main>
        <StoriesCarousel />
        <div className="layout">
          <div className="layout__side">
            {auth.status === 'loading' && (
              <p role="status" className="notice">
                Checking sign-in status…
              </p>
            )}
            {auth.status === 'error' && (
              <p role="alert" className="notice notice--error">
                {auth.message}
              </p>
            )}
            {auth.status === 'signed-out' && <AuthForm />}
          </div>
          <PostFeed posts={posts} status={status} onRetry={retry} />
        </div>
      </main>
    </>
  );
}
