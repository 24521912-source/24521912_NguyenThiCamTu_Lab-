import { useId, useState } from 'react';
import type { FormEvent } from 'react';

import { signIn } from '../auth/auth';

export function SignInForm() {
  const titleId = useId();
  const emailId = useId();
  const passwordId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);

    try {
      await signIn(String(data.get('email') ?? ''), String(data.get('password') ?? ''));
    } catch {
      setError('Sign-in failed. Check your email and password.');
      setPending(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} aria-labelledby={titleId}>
      <h2 id={titleId}>Sign in to upload</h2>

      <label htmlFor={emailId}>Email</label>
      <input id={emailId} name="email" type="email" autoComplete="email" required />

      <label htmlFor={passwordId}>Password</label>
      <input id={passwordId} name="password" type="password" autoComplete="current-password" required />

      {error && (
        <p className="message message--error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
