import { useActionState } from 'react';

import { describeAuthError, register, signIn } from '../auth/firebase.ts';

export function SignInForm() {
  const [error, submit, isPending] = useActionState(async (_previous: string | null, form: FormData) => {
    const authenticate = form.get('intent') === 'register' ? register : signIn;
    try {
      await authenticate(String(form.get('email')), String(form.get('password')));
      return null;
    } catch (cause: unknown) {
      return describeAuthError(cause);
    }
  }, null);

  return (
    <form action={submit} className="panel" aria-labelledby="sign-in-title">
      <h2 id="sign-in-title">Sign in</h2>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" minLength={6} required />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit" name="intent" value="sign-in" className="primary" disabled={isPending}>
          {isPending ? 'Please wait…' : 'Sign in'}
        </button>
        <button type="submit" name="intent" value="register" disabled={isPending}>
          Create account
        </button>
      </div>
    </form>
  );
}
