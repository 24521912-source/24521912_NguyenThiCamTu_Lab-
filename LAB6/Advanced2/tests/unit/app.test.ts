import { createServer } from 'node:http';

import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../../src/app.ts';
import type { AppDeps } from '../../src/app.ts';
import { loadConfig } from '../../src/config/env.ts';
import { errorHandler } from '../../src/http/errors.ts';
import { closeAll } from '../../src/lifecycle/shutdown.ts';

// These requests end before they need a database or a token.
const app = createApp({} as AppDeps);

describe('HTTP errors', () => {
  it('answers unknown routes and malformed JSON with safe JSON', async () => {
    const missing = await request(app).get('/nope').expect(404);
    expect(missing.body).toEqual({ error: { code: 'not_found', message: 'Not found.' } });

    const malformed = await request(app).post('/api/health').type('json').send('{"a":').expect(400);
    expect(malformed.body).toEqual({ error: { code: 'invalid_request', message: 'Invalid request body.' } });
  });

  it('hides the details of an unexpected async failure', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing = express();
    failing.get('/fail', async () => {
      throw new Error('password=hunter2');
    });
    failing.use(errorHandler);

    const response = await request(failing).get('/fail').expect(500);
    expect(response.text).not.toMatch(/hunter2|at .*\.ts/);
    expect(log).toHaveBeenCalledOnce();
  });
});

describe('environment', () => {
  const valid = {
    DATABASE_URL: 'postgresql://localhost/x',
    MONGODB_URI: 'mongodb://localhost/x',
    FIREBASE_PROJECT_ID: 'real-project',
    FIREBASE_WEB_API_KEY: 'web-key',
  };

  it('names the invalid variable without revealing its value', () => {
    expect(() => loadConfig({ ...valid, PORT: 'secret-value' })).toThrow(/PORT$/);
    expect(() => loadConfig({ ...valid, PORT: 'secret-value' })).not.toThrow(/secret-value/);
  });

  it('accepts all Pusher values or none, and gives the browser only the public ones', () => {
    const pusher = { PUSHER_APP_ID: '1', PUSHER_KEY: 'k', PUSHER_SECRET: 's', PUSHER_CLUSTER: 'c' };
    expect(loadConfig({ ...valid, PUSHER_KEY: '' }).pusher).toBeNull();
    expect(loadConfig({ ...valid, ...pusher }).pusher).toEqual({ appId: '1', key: 'k', secret: 's', cluster: 'c' });
    expect(loadConfig({ ...valid, ...pusher }).clientConfig).toEqual({
      signInUrl: 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=web-key',
      pusher: { key: 'k', cluster: 'c' },
    });
    expect(() => loadConfig({ ...valid, ...pusher, PUSHER_SECRET: '' })).toThrow(/PUSHER_SECRET$/);
  });

  it('refuses the Auth Emulator, which accepts unsigned tokens, for a real project', () => {
    const emulator = { ...valid, FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' };
    expect(() => loadConfig(emulator)).toThrow(/FIREBASE_AUTH_EMULATOR_HOST$/);
    expect(loadConfig({ ...emulator, FIREBASE_PROJECT_ID: 'demo-x' }).FIREBASE_PROJECT_ID).toBe('demo-x');
  });
});

describe('shutdown', () => {
  it('closes resources in order, even when one of them fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const closed: string[] = [];
    const server = createServer().listen(0);

    await closeAll(server, [
      async () => void closed.push('stream'),
      async () => Promise.reject(new Error('already closed')),
      async () => void closed.push('database'),
    ]);

    expect(server.listening).toBe(false);
    expect(closed).toEqual(['stream', 'database']);
  });
});
