import { createServer } from 'node:http';

import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config/env.ts';
import { errorHandler } from '../../src/http/errors.ts';
import { closeAll } from '../../src/lifecycle/shutdown.ts';

describe('HTTP errors', () => {
  it('answers unknown routes and malformed JSON with safe JSON', async () => {
    const missing = await request(createApp()).get('/nope').expect(404);
    expect(missing.body).toEqual({ error: { code: 'not_found', message: 'Not found.' } });

    const malformed = await request(createApp()).post('/api/health').type('json').send('{"a":').expect(400);
    expect(malformed.body).toEqual({ error: { code: 'invalid_request', message: 'Invalid request body.' } });
  });

  it('hides the details of an unexpected async failure', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = express();
    app.get('/fail', async () => {
      throw new Error('password=hunter2');
    });
    app.use(errorHandler);

    const response = await request(app).get('/fail').expect(500);
    expect(response.text).not.toMatch(/hunter2|at .*\.ts/);
    expect(log).toHaveBeenCalledOnce();
  });
});

describe('environment', () => {
  it('names the invalid variable without revealing its value', () => {
    expect(() => loadConfig({ PORT: 'secret-value', MONGODB_URI: 'mongodb://localhost/x' })).toThrow(/PORT$/);
    expect(() => loadConfig({ PORT: 'secret-value', MONGODB_URI: 'mongodb://localhost/x' })).not.toThrow(/secret-value/);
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
