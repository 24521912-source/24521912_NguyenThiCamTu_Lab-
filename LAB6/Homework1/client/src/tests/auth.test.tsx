import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FirebaseError } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getIdToken } from '../auth/auth';
import { useAuth } from '../auth/useAuth';
import { AuthForm } from '../components/AuthForm';

const auth = vi.hoisted(() => ({ currentUser: null as null | { getIdToken: () => Promise<string> } }));

vi.mock('../lib/firebase', () => ({ getFirebaseAuth: () => auth }));
vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChanged: vi.fn(),
}));

beforeEach(() => {
  auth.currentUser = null;
});

describe('getIdToken', () => {
  it('rejects when nobody is signed in', async () => {
    await expect(getIdToken()).rejects.toThrow('Sign in');
  });

  it('asks the SDK for the current token', async () => {
    auth.currentUser = { getIdToken: () => Promise.resolve('id-token') };
    await expect(getIdToken()).resolves.toBe('id-token');
  });
});

describe('useAuth', () => {
  it('keeps one listener in StrictMode, follows changes and unsubscribes', () => {
    const listeners = new Set<(user: unknown) => void>();
    vi.mocked(firebaseAuth.onAuthStateChanged).mockImplementation((_auth, next) => {
      const listener = next as (user: unknown) => void;
      listeners.add(listener);
      return () => listeners.delete(listener);
    });
    const emit = (user: unknown) => act(() => listeners.forEach((listener) => listener(user)));

    const { result, rerender, unmount } = renderHook(() => useAuth(), { wrapper: StrictMode });
    expect(result.current).toEqual({ status: 'loading' });
    expect(listeners.size).toBe(1);

    const subscriptions = vi.mocked(firebaseAuth.onAuthStateChanged).mock.calls.length;
    emit({ uid: 'u1', email: 'a@example.com' });
    expect(result.current).toEqual({ status: 'signed-in', uid: 'u1', email: 'a@example.com' });
    emit(null);
    expect(result.current).toEqual({ status: 'signed-out' });

    rerender();
    expect(firebaseAuth.onAuthStateChanged).toHaveBeenCalledTimes(subscriptions);

    unmount();
    expect(listeners.size).toBe(0);
  });
});

describe('AuthForm', () => {
  it('shows linked field errors and does not call Firebase for invalid input', async () => {
    const user = userEvent.setup();
    render(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), 'nope');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address.');
    expect(screen.getByLabelText('Password')).toBeInvalid();
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(firebaseAuth.signInWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('signs in with trimmed credentials and reports a safe error', async () => {
    const user = userEvent.setup();
    vi.mocked(firebaseAuth.signInWithEmailAndPassword).mockRejectedValue(
      new FirebaseError('auth/invalid-credential', 'raw provider text'),
    );
    render(<AuthForm />);

    await user.type(screen.getByLabelText('Email'), ' a@example.com ');
    await user.type(screen.getByLabelText('Password'), 'secret1{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is incorrect.');
    expect(firebaseAuth.signInWithEmailAndPassword).toHaveBeenCalledWith(auth, 'a@example.com', 'secret1');
  });

  it('registers a new account', async () => {
    const user = userEvent.setup();
    render(<AuthForm />);

    await user.click(screen.getByRole('button', { name: 'Create an account instead' }));
    await user.type(screen.getByLabelText('Email'), 'a@example.com');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Use at least 6 characters.');

    await user.type(screen.getByLabelText('Password'), 'er');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(firebaseAuth.createUserWithEmailAndPassword).toHaveBeenCalledWith(auth, 'a@example.com', 'shorter');
  });
});
