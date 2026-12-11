import {
  render,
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

import type {
  AuthState,
} from '../src/auth/auth.types';

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('../src/auth/useAuth', () => ({
  useAuth: mocks.useAuth,
}));

vi.mock('../src/auth/auth.service', () => ({
  login: mocks.login,
  register: mocks.register,
  logout: mocks.logout,
}));

import App from '../src/App';

const signedOut: AuthState = {
  status: 'signed-out',
  user: null,
  error: null,
};

const signedIn: AuthState = {
  status: 'signed-in',
  user: {
    uid: 'test-user',
    email: 'student@example.com',
  },
  error: null,
};

describe('Authentication application', () => {
  beforeEach(() => {
    mocks.useAuth
      .mockReset()
      .mockReturnValue(signedOut);

    mocks.logout
      .mockReset()
      .mockResolvedValue(undefined);
  });

  it('renders the application heading', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: 'Authentication Demo',
        level: 1,
      }),
    ).toBeInTheDocument();
  });

  it('displays the initial loading state', () => {
    mocks.useAuth.mockReturnValue({
      status: 'loading',
      user: null,
      error: null,
    });

    render(<App />);

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(
      'Checking authentication status...',
    );
  });

  it('displays the signed-out state', () => {
    render(<App />);

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(
      'You are not signed in.',
    );

    expect(
      screen.getByRole('button', {
        name: 'Register',
      }),
    ).toBeInTheDocument();
  });

  it('opens the login dialog', async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.click(
      screen.getByRole('button', {
        name: 'Sign in',
      }),
    );

    expect(
      screen.getByRole('dialog', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument();
  });

  it('opens the registration dialog', async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.click(
      screen.getByRole('button', {
        name: 'Register',
      }),
    );

    expect(
      screen.getByRole('dialog', {
        name: 'Create an account',
      }),
    ).toBeInTheDocument();
  });

  it('displays the signed-in user', () => {
    mocks.useAuth.mockReturnValue(signedIn);

    render(<App />);

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(
      'student@example.com',
    );
  });

  it('calls the logout service', async () => {
    const user = userEvent.setup();

    mocks.useAuth.mockReturnValue(signedIn);

    render(<App />);

    await user.click(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    );

    expect(
      mocks.logout,
    ).toHaveBeenCalledTimes(1);
  });

  it('displays logout errors', async () => {
    const user = userEvent.setup();

    mocks.useAuth.mockReturnValue(signedIn);

    mocks.logout.mockRejectedValueOnce(
      new Error('Network error'),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Unable to sign out. Please try again.',
    );
  });

  it('renders successfully in StrictMode', () => {
    render(<App />, {
      reactStrictMode: true,
    });

    expect(
      screen.getByRole('main'),
    ).toBeInTheDocument();
  });
});