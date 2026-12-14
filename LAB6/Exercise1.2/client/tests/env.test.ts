import { describe, expect, it } from 'vitest';

import { readFirebaseConfig } from '../src/config/env';

const validEnv = {
  VITE_FIREBASE_API_KEY: 'api-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo',
  VITE_FIREBASE_APP_ID: 'app-id',
};

describe('readFirebaseConfig', () => {
  it('maps valid public variables to Firebase options', () => {
    expect(readFirebaseConfig(validEnv)).toEqual({
      apiKey: 'api-key',
      authDomain: 'demo.firebaseapp.com',
      projectId: 'demo',
      appId: 'app-id',
    });
  });

  it('names every missing variable', () => {
    expect(() =>
      readFirebaseConfig({ ...validEnv, VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_APP_ID: undefined }),
    ).toThrowError('Missing Firebase configuration: VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID');
  });
});
