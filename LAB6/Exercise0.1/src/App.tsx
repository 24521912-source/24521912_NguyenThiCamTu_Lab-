import {
  useRef,
  useState,
} from 'react';

import { useAuth } from './auth/useAuth';
import { logout } from './auth/auth.service';

import AuthDialog from './components/AuthDialog';
import AuthStatus from './components/AuthStatus';
import LoginForm from './components/LoginForm';
import RegisterForm from './components/RegisterForm';

type DialogMode =
  | 'login'
  | 'register'
  | null;

export default function App() {
  const auth = useAuth();

  const [dialog, setDialog] =
    useState<DialogMode>(null);

  const [signingOut, setSigningOut] =
    useState(false);

  const [logoutError, setLogoutError] =
    useState('');

  const logoutInProgress = useRef(false);

  function closeDialog() {
    setDialog(null);
  }

  async function handleLogout() {
    if (logoutInProgress.current) {
      return;
    }

    logoutInProgress.current = true;

    setSigningOut(true);
    setLogoutError('');

    try {
      await logout();
    } catch {
      setLogoutError(
        'Unable to sign out. Please try again.',
      );
    } finally {
      logoutInProgress.current = false;
      setSigningOut(false);
    }
  }

  return (
    <main className="page">
      <section
        className="auth-card"
        aria-labelledby="page-title"
      >
        <span className="eyebrow">
          Lab 6 · Exercise 0.1
        </span>

        <h1 id="page-title">
          Authentication Demo
        </h1>

        <p className="description">
          Secure authentication with React 19,
          TypeScript, Zod, and Firebase.
        </p>

        <AuthStatus auth={auth} />

        {auth.status === 'signed-out' && (
          <div className="action-group">
            <button
              type="button"
              className="button button-primary"
              onClick={() => setDialog('login')}
            >
              Sign in
            </button>

            <button
              type="button"
              className="button button-secondary"
              onClick={() => setDialog('register')}
            >
              Register
            </button>
          </div>
        )}

        {auth.status === 'signed-in' && (
          <div className="action-group">
            <button
              type="button"
              className="button button-secondary"
              disabled={signingOut}
              onClick={handleLogout}
            >
              {signingOut
                ? 'Signing out...'
                : 'Sign out'}
            </button>
          </div>
        )}

        {logoutError && (
          <div
            className="error-panel"
            role="alert"
          >
            {logoutError}
          </div>
        )}

        <footer className="card-footer">
          Web Application Development
        </footer>
      </section>

      <AuthDialog
        open={dialog === 'login'}
        title="Sign in"
        onClose={closeDialog}
      >
        <LoginForm
          onSuccess={closeDialog}
        />
      </AuthDialog>

      <AuthDialog
        open={dialog === 'register'}
        title="Create an account"
        onClose={closeDialog}
      >
        <RegisterForm
          onSuccess={closeDialog}
        />
      </AuthDialog>
    </main>
  );
}