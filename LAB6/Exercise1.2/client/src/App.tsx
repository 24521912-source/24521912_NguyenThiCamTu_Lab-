import { signOut } from './auth/auth';
import { useAuthUser } from './auth/useAuthUser';
import { MediaUploadForm } from './components/MediaUploadForm';
import { SignInForm } from './components/SignInForm';

export default function App() {
  const auth = useAuthUser();

  return (
    <main className="app">
      <header className="app__header">
        <h1>Presigned Media Upload</h1>
        {auth.status === 'signed-in' && (
          <p className="app__user">
            Signed in as {auth.email ?? 'anonymous user'}{' '}
            <button type="button" onClick={() => void signOut()}>
              Sign out
            </button>
          </p>
        )}
      </header>

      {auth.status === 'loading' && <p role="status">Checking sign-in status…</p>}
      {auth.status === 'error' && (
        <p className="message message--error" role="alert">
          {auth.message}
        </p>
      )}
      {auth.status === 'signed-out' && <SignInForm />}
      {auth.status === 'signed-in' && <MediaUploadForm />}
    </main>
  );
}
