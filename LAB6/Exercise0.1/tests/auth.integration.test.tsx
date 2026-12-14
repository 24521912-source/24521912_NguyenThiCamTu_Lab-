import {
  act,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type {
  AuthUser,
} from '../src/auth/auth.types';

type AuthListener = (
  user: AuthUser | null,
) => void;

const mocks = vi.hoisted(() => ({
  auth: {
    name: 'integration-auth',
  },

  getFirebaseAuth: vi.fn(),
  subscribe: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('../src/config/firebase', () => ({
  getFirebaseAuth: mocks.getFirebaseAuth,
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: mocks.subscribe,

  signInWithEmailAndPassword:
    mocks.login,

  createUserWithEmailAndPassword:
    mocks.register,

  signOut: mocks.logout,
}));

import App from '../src/App';

const listeners =
  new Set<AuthListener>();

function emit(user: AuthUser | null) {
  for (const listener of listeners) {
    listener(user);
  }
}

function renderApplication() {
  const result = render(<App />, {
    reactStrictMode: true,
  });

  return result;
}

describe('Authentication integration', () => {
  beforeEach(() => {
    listeners.clear();

    mocks.getFirebaseAuth
      .mockReset()
      .mockReturnValue(mocks.auth);

    mocks.subscribe
      .mockReset()
      .mockImplementation(
        (
          _auth: object,
          listener: AuthListener,
        ) => {
          listeners.add(listener);

          return () => {
            listeners.delete(listener);
          };
        },
      );

    mocks.login
      .mockReset()
      .mockImplementation(
        async (
          _auth: object,
          email: string,
        ) => {
          const user = {
            uid: 'integration-user',
            email,
          };

          emit(user);

          return { user };
        },
      );

    mocks.register
      .mockReset()
      .mockImplementation(
        async (
          _auth: object,
          email: string,
        ) => {
          const user = {
            uid: 'registered-user',
            email,
          };

          emit(user);

          return { user };
        },
      );

    mocks.logout
      .mockReset()
      .mockImplementation(async () => {
        emit(null);
      });
  });

  it('completes the login and logout lifecycle', async () => {
    const user = userEvent.setup();

    const { unmount } =
      renderApplication();

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(
      'Checking authentication status...',
    );

    act(() => {
      emit(null);
    });

    const initialSubscriptions =
      mocks.subscribe.mock.calls.length;

    expect(listeners.size).toBe(1);

    await user.click(
      screen.getByRole('button', {
        name: 'Sign in',
      }),
    );

    const dialog = screen.getByRole(
      'dialog',
      { name: 'Sign in' },
    );

    await user.type(
      within(dialog).getByLabelText(
        'Email address',
      ),
      'student@example.com',
    );

    await user.type(
      within(dialog).getByLabelText(
        'Password',
      ),
      'password123',
    );

    expect(
      mocks.subscribe,
    ).toHaveBeenCalledTimes(
      initialSubscriptions,
    );

    await user.click(
      within(dialog).getByRole(
        'button',
        { name: 'Sign in' },
      ),
    );

    expect(
      await screen.findByText(
        'student@example.com',
      ),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog'),
      ).not.toBeInTheDocument();
    });

    expect(mocks.login).toHaveBeenCalledWith(
      mocks.auth,
      'student@example.com',
      'password123',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    );

    expect(
      await screen.findByText(
        'You are not signed in.',
      ),
    ).toBeInTheDocument();

    expect(
      mocks.logout,
    ).toHaveBeenCalledTimes(1);

    expect(listeners.size).toBe(1);

    unmount();

    expect(listeners.size).toBe(0);
  });

  it('completes the registration lifecycle', async () => {
    const user = userEvent.setup();

    renderApplication();

    act(() => {
      emit(null);
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Register',
      }),
    );

    const dialog = screen.getByRole(
      'dialog',
      {
        name: 'Create an account',
      },
    );

    await user.type(
      within(dialog).getByLabelText(
        'Email address',
      ),
      'new@example.com',
    );

    await user.type(
      within(dialog).getByLabelText(
        'Password',
      ),
      'password123',
    );

    await user.click(
      within(dialog).getByRole(
        'button',
        { name: 'Create account' },
      ),
    );

    expect(
      await screen.findByText(
        'new@example.com',
      ),
    ).toBeInTheDocument();

    expect(
      mocks.register,
    ).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog'),
      ).not.toBeInTheDocument();
    });

    expect(listeners.size).toBe(1);
  });

  it('rejects invalid data without authentication requests', async () => {
    const user = userEvent.setup();

    renderApplication();

    act(() => {
      emit(null);
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Register',
      }),
    );

    const dialog = screen.getByRole(
      'dialog',
    );

    await user.type(
      within(dialog).getByLabelText(
        'Email address',
      ),
      'invalid-email',
    );

    await user.type(
      within(dialog).getByLabelText(
        'Password',
      ),
      '123',
    );

    await user.click(
      within(dialog).getByRole(
        'button',
        { name: 'Create account' },
      ),
    );

    expect(
      within(dialog).getByText(
        'Enter a valid email address.',
      ),
    ).toBeInTheDocument();

    expect(
      within(dialog).getByText(
        'Password must contain at least 6 characters.',
      ),
    ).toBeInTheDocument();

    expect(
      mocks.register,
    ).not.toHaveBeenCalled();

    expect(
      mocks.login,
    ).not.toHaveBeenCalled();

    expect(listeners.size).toBe(1);
  });
});