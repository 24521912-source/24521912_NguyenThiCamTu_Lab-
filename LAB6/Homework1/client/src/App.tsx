import { signOut } from './auth/auth';
import { useAuth } from './auth/useAuth';
import { AuthForm } from './components/AuthForm';

export default function App() {
  const auth = useAuth();

  return (
    <main>
      <h1>#JusticeForHimassTanVuu</h1>
      {auth.status === 'loading' && <p role="status">Checking sign-in status…</p>}
      {auth.status === 'error' && <p role="alert">{auth.message}</p>}
      {auth.status === 'signed-out' && <AuthForm />}
      {auth.status === 'signed-in' && (
        <p>
          Signed in as {auth.email ?? 'member'}{' '}
          <button type="button" onClick={() => void signOut()}>
            Sign out
          </button>
        </p>
      )}
    </main>
  );
}
