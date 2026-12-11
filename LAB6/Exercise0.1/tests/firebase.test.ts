import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => ({
  app: {
    name: '[DEFAULT]',
  },

  auth: {
    name: 'mock-auth',
  },

  getApps: vi.fn(),
  initializeApp: vi.fn(),
  getAuth: vi.fn(),
}));

vi.mock('firebase/app', () => ({
  getApps: mocks.getApps,
  initializeApp: mocks.initializeApp,
}));

vi.mock('firebase/auth', () => ({
  getAuth: mocks.getAuth,
}));

import {
  getFirebaseAuth,
  readFirebaseConfig,
} from '../src/config/firebase';

describe('Firebase configuration', () => {
  beforeEach(() => {
    vi.stubEnv(
      'VITE_FIREBASE_API_KEY',
      'test-api-key',
    );

    vi.stubEnv(
      'VITE_FIREBASE_AUTH_DOMAIN',
      'demo.firebaseapp.com',
    );

    vi.stubEnv(
      'VITE_FIREBASE_PROJECT_ID',
      'demo-project',
    );

    vi.stubEnv(
      'VITE_FIREBASE_APP_ID',
      'test-app-id',
    );

    mocks.getApps
      .mockReset()
      .mockReturnValue([]);

    mocks.initializeApp
      .mockReset()
      .mockReturnValue(mocks.app);

    mocks.getAuth
      .mockReset()
      .mockReturnValue(mocks.auth);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reads configuration from environment variables', () => {
    expect(readFirebaseConfig()).toEqual({
      apiKey: 'test-api-key',
      authDomain: 'demo.firebaseapp.com',
      projectId: 'demo-project',
      appId: 'test-app-id',
    });
  });

  it('rejects missing configuration before initialization', () => {
    vi.stubEnv(
      'VITE_FIREBASE_API_KEY',
      '',
    );

    expect(() => getFirebaseAuth()).toThrow(
      'Missing Firebase configuration: VITE_FIREBASE_API_KEY.',
    );

    expect(
      mocks.initializeApp,
    ).not.toHaveBeenCalled();

    expect(
      mocks.getAuth,
    ).not.toHaveBeenCalled();
  });

  it('initializes Firebase when no default app exists', () => {
    const auth = getFirebaseAuth();

    expect(
      mocks.initializeApp,
    ).toHaveBeenCalledTimes(1);

    expect(
      mocks.getAuth,
    ).toHaveBeenCalledWith(mocks.app);

    expect(auth).toBe(mocks.auth);
  });

  it('reuses the default app on subsequent calls', () => {
    mocks.getApps
      .mockReturnValueOnce([])
      .mockReturnValue([mocks.app]);

    const firstAuth = getFirebaseAuth();
    const secondAuth = getFirebaseAuth();

    expect(
      mocks.initializeApp,
    ).toHaveBeenCalledTimes(1);

    expect(firstAuth).toBe(secondAuth);
  });
});