import { signOut } from '../auth/auth';
import type { AuthState } from '../auth/useAuth';

export function Header({ auth }: { auth: AuthState }) {
  return (
    <header className="site-header">
      <div>
        <h1>#JusticeForHimassTanVuu</h1>
        <p>A shared record of what people saw, in their own pictures and words.</p>
      </div>

      {auth.status === 'signed-in' && (
        <div className="account">
          <span>{auth.email ?? 'Signed in'}</span>
          <button type="button" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      )}
    </header>
  );
}
