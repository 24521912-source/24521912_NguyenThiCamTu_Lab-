import { AuthProvider, useAuth } from './auth/AuthProvider.tsx';
import type { Session } from './auth/AuthProvider.tsx';
import { signOut } from './auth/firebase.ts';
import { PostComposer } from './components/PostComposer.tsx';
import { PostFeed } from './components/PostFeed.tsx';
import { SignInForm } from './components/SignInForm.tsx';
import { usePosts } from './hooks/usePosts.ts';

export function Workspace({ session, tokenVersion }: { session: Session; tokenVersion: number }) {
  const { state, loadStatus, refresh, submit, dismiss, sync, isLive } = usePosts(session, tokenVersion);

  return (
    <>
      <PostComposer onSubmit={submit} />
      <PostFeed
        state={state}
        loadStatus={loadStatus}
        syncStatus={sync.status}
        isLive={isLive}
        onReload={() => void refresh()}
        onRetry={() => void sync.syncNow()}
        onDismiss={(operation) => void dismiss(operation)}
      />
    </>
  );
}

function Shell() {
  const auth = useAuth();

  return (
    <>
      <header className="site-header">
        <h1>Steady Feed</h1>
        {auth.status === 'signed-in' && (
          <div className="actions">
            <span>{auth.session.email}</span>
            <button type="button" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        )}
      </header>
      <main>
        {auth.status === 'loading' && <p role="status">Checking your session…</p>}
        {auth.status === 'error' && (
          <p role="alert" className="error">
            {auth.message}
          </p>
        )}
        {auth.status === 'signed-out' && <SignInForm />}
        {/* The key discards all state of the previous account. */}
        {auth.status === 'signed-in' && (
          <Workspace key={auth.session.uid} session={auth.session} tokenVersion={auth.tokenVersion} />
        )}
      </main>
    </>
  );
}

export function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
