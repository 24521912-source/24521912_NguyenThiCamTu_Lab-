import { useState } from 'react';

import {
  act,
  render,
  renderHook,
  screen,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: {
    name: 'mock-auth',
  },

  getFirebaseAuth: vi.fn(),
  subscribe: vi.fn(),
}));

vi.mock('../src/config/firebase', () => ({
  getFirebaseAuth: mocks.getFirebaseAuth,
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: mocks.subscribe,
}));

import { useAuth } from '../src/auth/useAuth';

interface MockUser {
  uid: string;
  email: string | null;
}

interface Subscription {
  active: boolean;
  next: (user: MockUser | null) => void;
  onError: (error: Error) => void;
  unsubscribe: () => void;
}

const subscriptions: Subscription[] = [];

const testUser: MockUser = {
  uid: 'test-user-001',
  email: 'student@example.com',
};

function getActiveSubscriptions() {
  return subscriptions.filter(
    (subscription) => subscription.active,
  );
}

function emitAuthState(user: MockUser | null) {
  act(() => {
    for (const subscription of getActiveSubscriptions()) {
      subscription.next(user);
    }
  });
}

function emitAuthError(error: Error) {
  act(() => {
    for (const subscription of getActiveSubscriptions()) {
      subscription.onError(error);
    }
  });
}

function TypingProbe() {
  const [email, setEmail] = useState('');
  const auth = useAuth();

  return (
    <main>
      <label htmlFor="probe-email">
        Email
      </label>

      <input
        id="probe-email"
        type="email"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
        }}
      />

      <p role="status">{auth.status}</p>
    </main>
  );
}

describe('Authentication lifecycle', () => {
  beforeEach(() => {
    subscriptions.length = 0;

    mocks.getFirebaseAuth
      .mockReset()
      .mockReturnValue(mocks.auth);

    mocks.subscribe.mockReset();

    mocks.subscribe.mockImplementation(
      (
        _auth: object,
        next: (user: MockUser | null) => void,
        onError: (error: Error) => void,
      ) => {
        const subscription: Subscription = {
          active: true,
          next,
          onError,

          unsubscribe: vi.fn(() => {
            subscription.active = false;
          }),
        };

        subscriptions.push(subscription);

        return subscription.unsubscribe;
      },
    );
  });

  it('starts with an initial loading state', () => {
    const { result } = renderHook(
      () => useAuth(),
    );

    expect(result.current).toEqual({
      status: 'loading',
      user: null,
      error: null,
    });

    expect(
      getActiveSubscriptions(),
    ).toHaveLength(1);
  });

  it('reports a signed-out user', () => {
    const { result } = renderHook(
      () => useAuth(),
    );

    emitAuthState(null);

    expect(result.current).toEqual({
      status: 'signed-out',
      user: null,
      error: null,
    });
  });

  it('reports a signed-in user', () => {
    const { result } = renderHook(
      () => useAuth(),
    );

    emitAuthState(testUser);

    expect(result.current).toEqual({
      status: 'signed-in',
      user: {
        uid: 'test-user-001',
        email: 'student@example.com',
      },
      error: null,
    });
  });

  it('handles sign-in and sign-out without resubscribing', () => {
    const { result } = renderHook(
      () => useAuth(),
    );

    const initialCount =
      mocks.subscribe.mock.calls.length;

    emitAuthState(null);

    expect(result.current.status).toBe(
      'signed-out',
    );

    emitAuthState(testUser);

    expect(result.current.status).toBe(
      'signed-in',
    );

    emitAuthState(null);

    expect(result.current.status).toBe(
      'signed-out',
    );

    expect(
      mocks.subscribe,
    ).toHaveBeenCalledTimes(initialCount);

    expect(
      getActiveSubscriptions(),
    ).toHaveLength(1);
  });

  it('handles authentication listener errors', () => {
    const { result } = renderHook(
      () => useAuth(),
    );

    emitAuthError(
      new Error('Authentication listener failed.'),
    );

    expect(result.current).toEqual({
      status: 'error',
      user: null,
      error:
        'Unable to determine authentication status.',
    });
  });

  it('handles missing Firebase configuration', () => {
    mocks.getFirebaseAuth.mockImplementationOnce(
      () => {
        throw new Error(
          'Missing Firebase configuration.',
        );
      },
    );

    const { result } = renderHook(
      () => useAuth(),
    );

    expect(result.current).toEqual({
      status: 'error',
      user: null,
      error:
        'Missing Firebase configuration.',
    });

    expect(
      mocks.subscribe,
    ).not.toHaveBeenCalled();
  });

  it('does not resubscribe during rerenders', () => {
    const { rerender } = renderHook(
      () => useAuth(),
    );

    const initialCount =
      mocks.subscribe.mock.calls.length;

    rerender();
    rerender();
    rerender();

    expect(
      mocks.subscribe,
    ).toHaveBeenCalledTimes(initialCount);

    expect(
      getActiveSubscriptions(),
    ).toHaveLength(1);
  });

  it('does not resubscribe while typing in StrictMode', async () => {
    const user = userEvent.setup();

    render(<TypingProbe />, {
      reactStrictMode: true,
    });

    emitAuthState(null);

    const initialCount =
      mocks.subscribe.mock.calls.length;

    expect(initialCount).toBeGreaterThanOrEqual(2);

    const emailInput = screen.getByRole(
      'textbox',
      { name: 'Email' },
    );

    await user.type(
      emailInput,
      'student@example.com',
    );

    expect(emailInput).toHaveValue(
      'student@example.com',
    );

    expect(
      mocks.subscribe,
    ).toHaveBeenCalledTimes(initialCount);

    expect(
      getActiveSubscriptions(),
    ).toHaveLength(1);

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('signed-out');
  });

  it('unsubscribes when the component unmounts', () => {
    const { unmount } = renderHook(
      () => useAuth(),
    );

    expect(
      getActiveSubscriptions(),
    ).toHaveLength(1);

    unmount();

    expect(
      getActiveSubscriptions(),
    ).toHaveLength(0);

    for (const subscription of subscriptions) {
      expect(
        subscription.unsubscribe,
      ).toHaveBeenCalledTimes(1);
    }
  });

  it('cleans up StrictMode subscriptions correctly', () => {
    const { unmount } = renderHook(
      () => useAuth(),
      {
        reactStrictMode: true,
      },
    );

    expect(
      mocks.subscribe.mock.calls.length,
    ).toBeGreaterThanOrEqual(2);

    expect(
      getActiveSubscriptions(),
    ).toHaveLength(1);

    for (const subscription of subscriptions) {
      if (!subscription.active) {
        expect(
          subscription.unsubscribe,
        ).toHaveBeenCalledTimes(1);
      }
    }

    unmount();

    expect(
      getActiveSubscriptions(),
    ).toHaveLength(0);

    for (const subscription of subscriptions) {
      expect(
        subscription.unsubscribe,
      ).toHaveBeenCalledTimes(1);
    }
  });
});