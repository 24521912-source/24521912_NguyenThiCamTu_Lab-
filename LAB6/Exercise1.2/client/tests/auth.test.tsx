import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const firebaseAuth = vi.hoisted(() => ({
  currentUser: null as null | { email: string | null; getIdToken: () => Promise<string> },
  listener: null as null | ((user: { email: string | null } | null) => void),
  unsubscribe: vi.fn(),
}));

vi.mock('firebase/app', () => ({
  getApps: () => [{ name: '[DEFAULT]' }],
  initializeApp: vi.fn(),
}));

vi.mock('firebase/auth', () => ({
  getAuth: () => firebaseAuth,
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChanged: (_auth: unknown, next: (user: { email: string | null } | null) => void) => {
    firebaseAuth.listener = next;
    return firebaseAuth.unsubscribe;
  },
}));

const { NotAuthenticatedError, getIdToken } = await import('../src/auth/auth');
const { useAuthUser } = await import('../src/auth/useAuthUser');

describe('getIdToken', () => {
  beforeEach(() => {
    firebaseAuth.currentUser = null;
  });

  it('refuses to produce a token when nobody is signed in', async () => {
    await expect(getIdToken()).rejects.toBeInstanceOf(NotAuthenticatedError);
  });

  it('returns the signed-in user ID token from the modular SDK', async () => {
    firebaseAuth.currentUser = { email: 'a@example.com', getIdToken: () => Promise.resolve('id-token') };

    await expect(getIdToken()).resolves.toBe('id-token');
  });
});

describe('useAuthUser', () => {
  it('tracks auth state and unsubscribes on unmount', async () => {
    const { result, unmount } = renderHook(() => useAuthUser());

    expect(result.current).toEqual({ status: 'loading' });

    firebaseAuth.listener?.({ email: 'a@example.com' });
    await waitFor(() => expect(result.current).toEqual({ status: 'signed-in', email: 'a@example.com' }));

    firebaseAuth.listener?.(null);
    await waitFor(() => expect(result.current).toEqual({ status: 'signed-out' }));

    unmount();
    expect(firebaseAuth.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
