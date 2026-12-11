import {
  useId,
  useRef,
  useState,
} from 'react';

import type {
  FormEvent,
} from 'react';

import {
  loginSchema,
  registrationSchema,
} from '../auth/auth.schemas';

import type {
  LoginCredentials,
} from '../auth/auth.types';

interface AuthFormProps {
  mode: 'login' | 'register';
  onSubmit: (
    credentials: LoginCredentials,
  ) => Promise<unknown>;
  onSuccess: () => void;
}

interface FieldErrors {
  email?: string;
  password?: string;
}

function getErrorMessage(
  error: unknown,
): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error
  ) {
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Invalid email or password.';

      case 'auth/email-already-in-use':
        return 'Unable to create an account with this email.';

      case 'auth/weak-password':
        return 'The password does not meet security requirements.';

      case 'auth/network-request-failed':
        return 'Network error. Please try again.';

      case 'auth/too-many-requests':
        return 'Too many attempts. Please try again later.';

      case 'auth/operation-not-allowed':
        return 'Email and password authentication is not enabled.';
    }
  }

  return 'Authentication failed. Please try again.';
}

export default function AuthForm({
  mode,
  onSubmit,
  onSuccess,
}: AuthFormProps) {
  const emailId = useId();
  const passwordId = useId();

  const emailErrorId = useId();
  const passwordErrorId = useId();

  const emailRef =
    useRef<HTMLInputElement>(null);

  const passwordRef =
    useRef<HTMLInputElement>(null);

  const requestInProgress = useRef(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [errors, setErrors] =
    useState<FieldErrors>({});

  const [requestError, setRequestError] =
    useState('');

  const [pending, setPending] =
    useState(false);

  const isRegister = mode === 'register';

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (requestInProgress.current) {
      return;
    }

    setErrors({});
    setRequestError('');

    const schema = isRegister
      ? registrationSchema
      : loginSchema;

    const result = schema.safeParse({
      email,
      password,
    });

    if (!result.success) {
      const nextErrors: FieldErrors = {};

      for (const issue of result.error.issues) {
        const field = issue.path[0];

        if (
          field === 'email' &&
          !nextErrors.email
        ) {
          nextErrors.email = issue.message;
        }

        if (
          field === 'password' &&
          !nextErrors.password
        ) {
          nextErrors.password = issue.message;
        }
      }

      setErrors(nextErrors);

      if (nextErrors.email) {
        emailRef.current?.focus();
      } else if (nextErrors.password) {
        passwordRef.current?.focus();
      }

      return;
    }

    requestInProgress.current = true;
    setPending(true);

    try {
      await onSubmit(result.data);

      setEmail('');
      setPassword('');

      onSuccess();
    } catch (error: unknown) {
      setRequestError(
        getErrorMessage(error),
      );
    } finally {
      requestInProgress.current = false;
      setPending(false);
    }
  }

  return (
    <form
      className="auth-form"
      onSubmit={handleSubmit}
      noValidate
      aria-busy={pending}
    >
      <div className="form-field">
        <label htmlFor={emailId}>
          Email address
        </label>

        <input
          ref={emailRef}
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          required
          disabled={pending}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={
            errors.email
              ? emailErrorId
              : undefined
          }
          onChange={(event) => {
            setEmail(event.target.value);

            setErrors((previous) => ({
              ...previous,
              email: undefined,
            }));

            setRequestError('');
          }}
        />

        {errors.email && (
          <p
            id={emailErrorId}
            className="field-error"
            role="alert"
          >
            {errors.email}
          </p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor={passwordId}>
          Password
        </label>

        <input
          ref={passwordRef}
          id={passwordId}
          name="password"
          type="password"
          autoComplete={
            isRegister
              ? 'new-password'
              : 'current-password'
          }
          value={password}
          required
          disabled={pending}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={
            errors.password
              ? passwordErrorId
              : undefined
          }
          onChange={(event) => {
            setPassword(event.target.value);

            setErrors((previous) => ({
              ...previous,
              password: undefined,
            }));

            setRequestError('');
          }}
        />

        {errors.password && (
          <p
            id={passwordErrorId}
            className="field-error"
            role="alert"
          >
            {errors.password}
          </p>
        )}
      </div>

      {isRegister && (
        <p className="field-hint">
          Use at least 6 characters.
        </p>
      )}

      {requestError && (
        <div
          className="error-panel"
          role="alert"
        >
          {requestError}
        </div>
      )}

      <button
        type="submit"
        className="button button-primary"
        disabled={pending}
      >
        {pending
          ? isRegister
            ? 'Creating account...'
            : 'Signing in...'
          : isRegister
            ? 'Create account'
            : 'Sign in'}
      </button>

      {pending && (
        <p role="status" className="field-hint">
          Please wait.
        </p>
      )}
    </form>
  );
}