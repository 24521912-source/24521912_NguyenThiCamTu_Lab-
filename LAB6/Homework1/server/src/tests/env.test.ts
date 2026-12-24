import { describe, expect, it } from 'vitest';

import { loadServerConfig } from '../config/env.js';

const required = {
  FIREBASE_PROJECT_ID: 'demo',
  MONGODB_URI: 'mongodb://127.0.0.1/test',
  CLIENT_ORIGIN: 'http://localhost:5173',
};
const cloudinary = { CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: '1', CLOUDINARY_API_SECRET: 'top-secret' };

describe('loadServerConfig', () => {
  it('disables an integration whose variables are all blank', () => {
    const config = loadServerConfig({ ...required, CLOUDINARY_CLOUD_NAME: '', CLOUDINARY_API_KEY: '' });
    expect(config).toMatchObject({ PORT: 4100, storage: null, pusher: null });
  });

  it('enables a fully configured integration', () => {
    expect(loadServerConfig({ ...required, ...cloudinary }).storage).toEqual({
      cloudName: 'demo',
      apiKey: '1',
      apiSecret: 'top-secret',
    });
  });

  it('rejects partial or missing configuration by name, without printing values', () => {
    const partial = () => loadServerConfig({ ...required, CLOUDINARY_API_SECRET: 'top-secret' });
    expect(partial).toThrow(/CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY/);
    expect(partial).not.toThrow(/top-secret/);
    expect(() => loadServerConfig({})).toThrow(/FIREBASE_PROJECT_ID, MONGODB_URI, CLIENT_ORIGIN/);
  });
});
