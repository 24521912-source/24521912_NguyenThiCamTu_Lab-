import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { z } from 'zod';

import { describeAuthError, register, registerSchema, signIn, signInSchema } from './auth.ts';

const MODES = {
  signIn: { title: 'Sign in', switchLabel: 'Create an account instead', schema: signInSchema, submit: signIn },
  register: { title: 'Create account', switchLabel: 'Sign in instead', schema: registerSchema, submit: register },
};

interface FieldErrors {
  email?: string[];
  password?: string[];
}

export function AuthForm() {
  const id = useId();
  const [mode, setMode] = useState<keyof typeof MODES>('signIn');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Blocks a second submit fired before the disabled button renders.
  const pendingRef = useRef(false);
  const { title, switchLabel, schema, submit } = MODES[mode];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;

    const form = event.currentTarget;
    const parsed = schema.safeParse(Object.fromEntries(new FormData(form)));
    setFailure(null);

    if (!parsed.success) {
      const next: FieldErrors = z.flattenError(parsed.error).fieldErrors;
      setErrors(next);
      form.querySelector<HTMLInputElement>(`[name="${next.email ? 'email' : 'password'}"]`)?.focus();
      return;
    }

    setErrors({});
    pendingRef.current = true;
    setPending(true);
    try {
      await submit(parsed.data);
    } catch (error: unknown) {
      setFailure(describeAuthError(error));
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} aria-labelledby={`${id}-title`} aria-busy={pending} noValidate>
      <h2 id={`${id}-title`}>{title}</h2>
      <p className="hint">Reading needs no account. Publishing, signing and reacting do.</p>

      <label htmlFor={`${id}-email`}>Email</label>
      <input
        id={`${id}-email`}
        name="email"
        type="email"
        autoComplete="email"
        required
        aria-invalid={Boolean(errors.email)}
        aria-describedby={errors.email && `${id}-email-error`}
      />
      {errors.email && (
        <p id={`${id}-email-error`} className="error">
          {errors.email[0]}
        </p>
      )}

      <label htmlFor={`${id}-password`}>Password</label>
      <input
        id={`${id}-password`}
        name="password"
        type="password"
        autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
        required
        aria-invalid={Boolean(errors.password)}
        aria-describedby={errors.password && `${id}-password-error`}
      />
      {errors.password && (
        <p id={`${id}-password-error`} className="error">
          {errors.password[0]}
        </p>
      )}

      {failure && (
        <p className="error" role="alert">
          {failure}
        </p>
      )}

      <button type="submit" className="primary" disabled={pending}>
        {pending ? 'Please wait…' : title}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setMode(mode === 'signIn' ? 'register' : 'signIn');
          setErrors({});
          setFailure(null);
        }}
      >
        {switchLabel}
      </button>
    </form>
  );
}
