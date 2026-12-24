import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { messageOf, request, type Session } from './api.ts';
import { StreamPanel } from './StreamPanel.tsx';
import { UploadPanel } from './UploadPanel.tsx';
import { z } from './zod.ts';

const userSchema = z.object({ id: z.string(), role: z.enum(['editor', 'viewer']) });

function SignInForm({ onSignIn }: { onSignIn: (session: Session) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  async function signIn(event: SubmitEvent) {
    event.preventDefault();
    const token = input.current?.value.trim() ?? '';
    setError('');
    try {
      const user = userSchema.parse(await (await request('/me', token)).json());
      onSignIn({ token, ...user });
    } catch (caught) {
      setError(messageOf(caught));
      input.current?.focus();
    }
  }

  return (
    <form className="panel" onSubmit={(event) => void signIn(event)}>
      <label htmlFor="token">Access token</label>
      <input
        ref={input}
        id="token"
        type="password"
        autoComplete="current-password"
        required
        aria-invalid={error !== ''}
        aria-describedby="token-hint token-error"
      />
      <p id="token-hint" className="hint">
        Use a token from API_USERS in the server environment. It stays in memory until you sign out or reload.
      </p>
      <p id="token-error" className="error" role="alert">
        {error}
      </p>
      <div className="actions">
        <button type="submit">Sign in</button>
      </div>
    </form>
  );
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(session);

  // Signing in or out removes the focused control, so focus moves to the heading that describes the new state.
  useEffect(() => {
    if (previous.current !== session) heading.current?.focus();
    previous.current = session;
  }, [session]);

  return (
    <>
      <header>
        <h1>Media and stream workbench</h1>
      </header>
      <main>
        <div className="session">
          <h2 ref={heading} tabIndex={-1}>
            {session ? `Signed in as ${session.id} (${session.role})` : 'Sign in'}
          </h2>
          {session && (
            <button type="button" className="secondary" onClick={() => setSession(null)}>
              Sign out
            </button>
          )}
        </div>
        {session ? (
          <>
            <UploadPanel session={session} />
            <StreamPanel session={session} />
          </>
        ) : (
          <SignInForm onSignIn={setSession} />
        )}
      </main>
    </>
  );
}
