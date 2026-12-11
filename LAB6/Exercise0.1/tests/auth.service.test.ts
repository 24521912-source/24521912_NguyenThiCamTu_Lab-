import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { ZodError } from 'zod';

const mocks = vi.hoisted(() => ({
  auth: {
    name: 'mock-auth',
  },

  credential: {
    user: {
      uid: 'test-user',
      email: 'student@example.com',
    },
  },

  getFirebaseAuth: vi.fn(),
  signIn: vi.fn(),
  register: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('../src/config/firebase', () => ({
  getFirebaseAuth: mocks.getFirebaseAuth,
}));

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: mocks.signIn,

  createUserWithEmailAndPassword:
    mocks.register,

  signOut: mocks.signOut,
}));

import {
  login,
  register,
  logout,
} from '../src/auth/auth.service';

describe('Authentication service', () => {
  beforeEach(() => {
    mocks.getFirebaseAuth
      .mockReset()
      .mockReturnValue(mocks.auth);

    mocks.signIn
      .mockReset()
      .mockResolvedValue(mocks.credential);

    mocks.register
      .mockReset()
      .mockResolvedValue(mocks.credential);

    mocks.signOut
      .mockReset()
      .mockResolvedValue(undefined);
  });

  describe('Login', () => {
    it('calls Firebase with valid credentials', async () => {
      const result = await login({
        email: 'student@example.com',
        password: 'password123',
      });

      expect(mocks.signIn).toHaveBeenCalledWith(
        mocks.auth,
        'student@example.com',
        'password123',
      );

      expect(result).toBe(mocks.credential);
    });

    it('does not call Firebase for an invalid email', async () => {
      await expect(
        login({
          email: 'invalid-email',
          password: 'password123',
        }),
      ).rejects.toBeInstanceOf(ZodError);

      expect(mocks.signIn).not.toHaveBeenCalled();

      expect(
        mocks.getFirebaseAuth,
      ).not.toHaveBeenCalled();
    });

    it('does not call Firebase for an empty password', async () => {
      await expect(
        login({
          email: 'student@example.com',
          password: '',
        }),
      ).rejects.toBeInstanceOf(ZodError);

      expect(mocks.signIn).not.toHaveBeenCalled();

      expect(
        mocks.getFirebaseAuth,
      ).not.toHaveBeenCalled();
    });

    it('passes the normalized email to Firebase', async () => {
      await login({
        email: ' student@example.com ',
        password: 'password123',
      });

      expect(mocks.signIn).toHaveBeenCalledWith(
        mocks.auth,
        'student@example.com',
        'password123',
      );
    });

    it('propagates Firebase authentication errors', async () => {
      mocks.signIn.mockRejectedValueOnce(
        new Error('auth/invalid-credential'),
      );

      await expect(
        login({
          email: 'student@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(
        'auth/invalid-credential',
      );
    });
  });

  describe('Registration', () => {
    it('calls Firebase with a valid payload', async () => {
      const result = await register({
        email: 'student@example.com',
        password: 'password123',
      });

      expect(mocks.register).toHaveBeenCalledWith(
        mocks.auth,
        'student@example.com',
        'password123',
      );

      expect(result).toBe(mocks.credential);
    });

    it('rejects a short password before calling Firebase', async () => {
      await expect(
        register({
          email: 'student@example.com',
          password: '123',
        }),
      ).rejects.toBeInstanceOf(ZodError);

      expect(
        mocks.register,
      ).not.toHaveBeenCalled();

      expect(
        mocks.getFirebaseAuth,
      ).not.toHaveBeenCalled();
    });

    it('rejects an invalid registration email', async () => {
      await expect(
        register({
          email: 'invalid-email',
          password: 'password123',
        }),
      ).rejects.toBeInstanceOf(ZodError);

      expect(
        mocks.register,
      ).not.toHaveBeenCalled();

      expect(
        mocks.getFirebaseAuth,
      ).not.toHaveBeenCalled();
    });

    it('propagates Firebase registration errors', async () => {
      mocks.register.mockRejectedValueOnce(
        new Error('auth/email-already-in-use'),
      );

      await expect(
        register({
          email: 'student@example.com',
          password: 'password123',
        }),
      ).rejects.toThrow(
        'auth/email-already-in-use',
      );
    });
  });

  describe('Logout', () => {
    it('signs out using the auth instance', async () => {
      await logout();

      expect(
        mocks.signOut,
      ).toHaveBeenCalledTimes(1);

      expect(
        mocks.signOut,
      ).toHaveBeenCalledWith(mocks.auth);
    });

    it('propagates sign-out errors', async () => {
      mocks.signOut.mockRejectedValueOnce(
        new Error('Sign-out failed.'),
      );

      await expect(logout()).rejects.toThrow(
        'Sign-out failed.',
      );
    });
  });
});