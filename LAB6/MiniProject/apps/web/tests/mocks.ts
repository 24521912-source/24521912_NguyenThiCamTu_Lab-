import type { Delta } from '@s3t/contracts';
import { act } from '@testing-library/react';
import { vi } from 'vitest';

import type { subscribeToDeltas } from '../src/lib/pusher.ts';

/*
 * Test doubles for the browser's external services. This file must not import the app, because the
 * mocked modules load it. A test file that renders the app calls
 *   vi.mock('firebase/auth', () => import('./mocks.ts').then((m) => m.firebaseAuthMock));
 *   vi.mock('../src/lib/pusher.ts', () => import('./mocks.ts').then((m) => m.pusherMock));
 */
type User = { uid: string; email: string; getIdToken: () => Promise<string> };
type Listener = Parameters<typeof subscribeToDeltas>[0];

let authListener: (user: User | null) => void = () => {};
let currentUser: User | null = null;
let liveListener: Listener | null = null;
export const unsubscribe = vi.fn();

export function setUser(name: string | null) {
  currentUser = name === null ? null : { uid: `${name}-uid`, email: `${name}@example.com`, getIdToken: async () => `${name}-token` };
  authListener(currentUser);
}

export const firebaseAuthMock = {
  getAuth: () => ({
    get currentUser() {
      return currentUser;
    },
  }),
  onAuthStateChanged: (_auth: unknown, next: typeof authListener) => {
    authListener = next;
    next(currentUser);
    return () => {};
  },
  signInWithEmailAndPassword: vi.fn(async (_auth: unknown, email: string) => setUser(email.split('@')[0] ?? '')),
  createUserWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(async () => setUser(null)),
};

export const pusherMock = {
  subscribeToDeltas: (listener: Listener) => {
    liveListener = listener;
    return () => {
      liveListener = null;
      unsubscribe();
    };
  },
};

export const live = {
  emit: (...deltas: Delta[]) => act(() => deltas.forEach((delta) => liveListener?.onDelta(delta))),
  connect: () =>
    act(() => {
      liveListener?.onConnection('live');
      liveListener?.onSubscribed();
    }),
  disconnect: () => act(() => liveListener?.onConnection('reconnecting')),
};
