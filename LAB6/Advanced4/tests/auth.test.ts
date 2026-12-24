import express from 'express';
import { describe, expect, it, vi } from 'vitest';
import { authenticate, requireRole } from '../server/auth.ts';
import { errorHandler } from '../server/errors.ts';
import { bearer, serve, testConfig, TOKENS } from './helpers.ts';

describe('authentication', () => {
  it('identifies a user by token', async () => {
    const response = await fetch(`${await serve()}/api/me`, { headers: bearer('alice') });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: 'alice', role: 'editor' });
  });

  it.each([
    ['no header', undefined],
    ['wrong token', `Bearer ${'x'.repeat(37)}`],
    ['token prefix', `Bearer ${TOKENS.alice.slice(0, -1)}`],
    ['wrong scheme', `Basic ${TOKENS.alice}`],
    ['empty token', 'Bearer '],
  ])('returns 401 for %s', async (_name, value) => {
    const response = await fetch(`${await serve()}/api/me`, { headers: value ? { Authorization: value } : {} });
    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toBe('Bearer');
    expect(await response.json()).toEqual({ error: 'Sign in with a valid access token' });
  });

  it('does not reveal unknown API routes to anonymous callers', async () => {
    const base = await serve();
    expect((await fetch(`${base}/api/unknown`)).status).toBe(401);
    expect((await fetch(`${base}/api/unknown`, { headers: bearer('alice') })).status).toBe(404);
  });
});

describe('roles', () => {
  const app = () =>
    express()
      .get('/edit', authenticate(testConfig().users), requireRole('editor'), (_req, res) => void res.json({ ok: true }))
      .get('/unguarded', requireRole('editor'), (_req, res) => void res.json({ ok: true }))
      .use(errorHandler);

  it('returns 403 for an insufficient role and 200 for the right one', async () => {
    const base = await serve(app());
    expect((await fetch(`${base}/edit`, { headers: bearer('carol') })).status).toBe(403);
    expect((await fetch(`${base}/edit`, { headers: bearer('alice') })).status).toBe(200);
  });

  it('fails closed when authentication is missing from the route', async () => {
    expect((await fetch(`${await serve(app())}/unguarded`, { headers: bearer('alice') })).status).toBe(401);
  });
});

describe('error responses', () => {
  it('hides the details of unexpected errors', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = express()
      .get('/boom', () => Promise.reject(new Error('secret at D:\\private\\file.ts')))
      .use(errorHandler);
    const response = await fetch(`${await serve(app)}/boom`);
    expect(response.status).toBe(500);
    expect(await response.text()).toBe('{"error":"Internal server error"}');
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it('answers a malformed URL with a JSON 400', async () => {
    const app = express()
      .get('/items/:id', (_req, res) => void res.end())
      .use(errorHandler);
    const response = await fetch(`${await serve(app)}/items/%E0%A4%A`);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid request' });
  });
});
