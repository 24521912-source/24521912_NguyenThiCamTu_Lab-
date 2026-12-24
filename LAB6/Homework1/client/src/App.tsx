import { useAuth } from './auth/useAuth';
import { AuthForm } from './components/AuthForm';
import { EvidenceUploadForm } from './components/EvidenceUploadForm';
import { Header } from './components/Header';
import { PostFeed } from './components/PostFeed';
import { StoriesCarousel } from './components/StoriesCarousel';
import { usePosts } from './hooks/usePosts';

export default function App() {
  const auth = useAuth();
  const { posts, pending, status, retry, submitEvidence } = usePosts();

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
            {auth.status === 'signed-in' && <EvidenceUploadForm pending={pending} onSubmit={submitEvidence} />}
          </div>
          <PostFeed posts={posts} pending={pending} status={status} onRetry={retry} />
        </div>
      </main>
    </>
  );
}
