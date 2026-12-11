import {
  act,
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

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
}));

vi.mock('../src/auth/auth.service', () => ({
  login: mocks.login,
}));

import LoginForm from '../src/components/LoginForm';

describe('Login form', () => {
  beforeEach(() => {
    mocks.login
      .mockReset()
      .mockResolvedValue(undefined);
  });

  it('provides associated input labels', () => {
    render(
      <LoginForm onSuccess={vi.fn()} />,
    );

    expect(
      screen.getByLabelText('Email address'),
    ).toHaveAttribute('type', 'email');

    expect(
      screen.getByLabelText('Password'),
    ).toHaveAttribute('type', 'password');
  });

  it('rejects invalid credentials without calling Firebase', async () => {
    const user = userEvent.setup();

    render(
      <LoginForm onSuccess={vi.fn()} />,
    );

    await user.type(
      screen.getByLabelText('Email address'),
      'invalid-email',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Sign in',
      }),
    );

    expect(
      screen.getByText(
        'Enter a valid email address.',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Password is required.',
      ),
    ).toBeInTheDocument();

    expect(
      mocks.login,
    ).not.toHaveBeenCalled();

    expect(
      screen.getByLabelText('Email address'),
    ).toHaveFocus();
  });

  it('submits valid credentials', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    render(
      <LoginForm onSuccess={onSuccess} />,
    );

    await user.type(
      screen.getByLabelText('Email address'),
      'student@example.com',
    );

    await user.type(
      screen.getByLabelText('Password'),
      'password123',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Sign in',
      }),
    );

    expect(mocks.login).toHaveBeenCalledWith({
      email: 'student@example.com',
      password: 'password123',
    });

    expect(
      onSuccess,
    ).toHaveBeenCalledTimes(1);
  });

  it('supports keyboard submission', async () => {
    const user = userEvent.setup();

    render(
      <LoginForm onSuccess={vi.fn()} />,
    );

    await user.type(
      screen.getByLabelText('Email address'),
      'student@example.com',
    );

    await user.type(
      screen.getByLabelText('Password'),
      'password123{Enter}',
    );

    expect(
      mocks.login,
    ).toHaveBeenCalledTimes(1);
  });

  it('prevents duplicate requests while pending', async () => {
    const user = userEvent.setup();

    let resolveRequest:
      | (() => void)
      | undefined;

    mocks.login.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveRequest = resolve;
        }),
    );

    render(
      <LoginForm onSuccess={vi.fn()} />,
    );

    await user.type(
      screen.getByLabelText('Email address'),
      'student@example.com',
    );

    await user.type(
      screen.getByLabelText('Password'),
      'password123',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Sign in',
      }),
    );

    const pendingButton = screen.getByRole(
      'button',
      { name: 'Signing in...' },
    );

    expect(pendingButton).toBeDisabled();

    await user.click(pendingButton);

    expect(
      mocks.login,
    ).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest?.();
    });
  });

  it('displays authentication errors', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    mocks.login.mockRejectedValueOnce({
      code: 'auth/invalid-credential',
    });

    render(
      <LoginForm onSuccess={onSuccess} />,
    );

    await user.type(
      screen.getByLabelText('Email address'),
      'student@example.com',
    );

    await user.type(
      screen.getByLabelText('Password'),
      'wrong-password',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Sign in',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Invalid email or password.',
    );

    expect(onSuccess).not.toHaveBeenCalled();
  });
});