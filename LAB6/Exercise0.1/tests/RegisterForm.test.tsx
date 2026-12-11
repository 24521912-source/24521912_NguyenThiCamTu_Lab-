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

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
}));

vi.mock('../src/auth/auth.service', () => ({
  register: mocks.register,
}));

import RegisterForm from '../src/components/RegisterForm';

describe('Registration form', () => {
  beforeEach(() => {
    mocks.register
      .mockReset()
      .mockResolvedValue(undefined);
  });

  it('uses new-password autocomplete', () => {
    render(
      <RegisterForm onSuccess={vi.fn()} />,
    );

    expect(
      screen.getByLabelText('Password'),
    ).toHaveAttribute(
      'autocomplete',
      'new-password',
    );
  });

  it('rejects a short password', async () => {
    const user = userEvent.setup();

    render(
      <RegisterForm onSuccess={vi.fn()} />,
    );

    await user.type(
      screen.getByLabelText('Email address'),
      'student@example.com',
    );

    await user.type(
      screen.getByLabelText('Password'),
      '123',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Create account',
      }),
    );

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Password must contain at least 6 characters.',
    );

    expect(
      mocks.register,
    ).not.toHaveBeenCalled();
  });

  it('submits a valid registration payload', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    render(
      <RegisterForm onSuccess={onSuccess} />,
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
        name: 'Create account',
      }),
    );

    expect(
      mocks.register,
    ).toHaveBeenCalledWith({
      email: 'student@example.com',
      password: 'password123',
    });

    expect(
      onSuccess,
    ).toHaveBeenCalledTimes(1);
  });

  it('displays registration errors', async () => {
    const user = userEvent.setup();

    mocks.register.mockRejectedValueOnce({
      code: 'auth/email-already-in-use',
    });

    render(
      <RegisterForm onSuccess={vi.fn()} />,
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
        name: 'Create account',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Unable to create an account with this email.',
    );
  });
});