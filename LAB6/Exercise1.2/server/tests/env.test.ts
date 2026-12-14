import { describe, expect, it } from 'vitest';

import { loadServerConfig } from '../src/config/env.js';

const validEnv = {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/test',
  FIREBASE_PROJECT_ID: 'demo-project',
  R2_ACCOUNT_ID: 'account',
  R2_ACCESS_KEY_ID: 'access-key',
  R2_SECRET_ACCESS_KEY: 'super-secret-value',
  R2_BUCKET: 'bucket',
  CDN_BASE_URL: 'https://media.example.com/',
};

describe('loadServerConfig', () => {
  it('parses a valid environment and applies defaults', () => {
    const config = loadServerConfig(validEnv);

    expect(config.PORT).toBe(4000);
    expect(config.UPLOAD_URL_TTL_SECONDS).toBe(120);
    expect(config.CDN_BASE_URL).toBe('https://media.example.com');
    expect(config.STORAGE_ENDPOINT).toBe('https://account.r2.cloudflarestorage.com');
  });

  it('uses STORAGE_ENDPOINT instead of the R2 account endpoint when provided', () => {
    const config = loadServerConfig({
      ...validEnv,
      R2_ACCOUNT_ID: '',
      STORAGE_ENDPOINT: 'http://127.0.0.1:9000/',
    });

    expect(config.STORAGE_ENDPOINT).toBe('http://127.0.0.1:9000');
  });

  it('requires either R2_ACCOUNT_ID or STORAGE_ENDPOINT', () => {
    expect(() => loadServerConfig({ ...validEnv, R2_ACCOUNT_ID: '' })).toThrowError('R2_ACCOUNT_ID');
  });

  it('lists invalid variable names without echoing secret values', () => {
    const { R2_BUCKET: _omitted, ...env } = validEnv;
    void _omitted;

    let message = '';
    try {
      loadServerConfig({ ...env, CDN_BASE_URL: 'not-a-url' });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain('R2_BUCKET');
    expect(message).toContain('CDN_BASE_URL');
    expect(message).not.toContain('super-secret-value');
  });

  it('rejects blank secrets', () => {
    expect(() => loadServerConfig({ ...validEnv, R2_SECRET_ACCESS_KEY: '   ' })).toThrowError(
      'R2_SECRET_ACCESS_KEY',
    );
  });

  it.each(['0', '301', '1.5', 'abc'])('rejects UPLOAD_URL_TTL_SECONDS=%s', (value) => {
    expect(() => loadServerConfig({ ...validEnv, UPLOAD_URL_TTL_SECONDS: value })).toThrowError(
      'UPLOAD_URL_TTL_SECONDS',
    );
  });

  it('accepts the 300-second maximum', () => {
    expect(loadServerConfig({ ...validEnv, UPLOAD_URL_TTL_SECONDS: '300' }).UPLOAD_URL_TTL_SECONDS).toBe(300);
  });
});
