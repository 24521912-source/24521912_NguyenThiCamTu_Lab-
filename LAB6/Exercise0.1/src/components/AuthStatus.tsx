import type {
  AuthState,
} from '../auth/auth.types';

interface AuthStatusProps {
  auth: AuthState;
}

export default function AuthStatus({
  auth,
}: AuthStatusProps) {
  switch (auth.status) {
    case 'loading':
      return (
        <div
          className="status-panel status-neutral"
          role="status"
        >
          Checking authentication status...
        </div>
      );

    case 'signed-out':
      return (
        <div
          className="status-panel status-neutral"
          role="status"
        >
          You are not signed in.
        </div>
      );

    case 'signed-in':
      return (
        <div
          className="status-panel status-success"
          role="status"
        >
          <strong>Signed in</strong>

          <span>
            {auth.user.email ?? auth.user.uid}
          </span>
        </div>
      );

    case 'error':
      return (
        <div
          className="error-panel"
          role="alert"
        >
          {auth.error}
        </div>
      );
  }
}