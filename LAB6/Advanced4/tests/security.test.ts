import { describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import type { Config } from '../server/config.ts';
import { bearer, serve, testConfig } from './helpers.ts';

const DEV = 'http://127.0.0.1:5173';
const OWN = 'http://127.0.0.1:4400';
const start = (overrides: Partial<Config> = {}) => serve(createApp(testConfig({ corsOrigins: [DEV], ...overrides })));

describe('security headers', () => {
  it('sends a strict content security policy', async () => {
    const response = await fetch(`${await start()}/api/me`, { headers: bearer('alice') });
    const policy = response.headers.get('content-security-policy') ?? '';
    expect(policy.split(';')).toEqual([
      "default-src 'none'",
      "script-src 'self'",
      "style-src 'self'",
      "img-src 'self' blob:",
      "connect-src 'self'",
      "form-action 'none'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
    ]);
    expect(policy).not.toMatch(/\*|unsafe-inline|unsafe-eval/);
  });

  it.each([
    ['success', '/api/me', bearer('alice'), 200],
    ['authentication error', '/api/me', {}, 401],
    ['refused origin', '/api/me', { Origin: 'https://evil.example' }, 403],
    ['missing page', '/missing', {}, 404],
    ['malformed URL', '/api/media/%E0%A4%A', bearer('alice'), 400],
  ])('are present on: %s', async (_name, path, headers, status) => {
    const response = await fetch(`${await start()}${path}`, { headers });
    expect(response.status).toBe(status);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.has('x-powered-by')).toBe(false);
  });

  it.each([
    ['off', null],
    ['basic', 'max-age=31536000'],
    ['preload', 'max-age=63072000; includeSubDomains; preload'],
  ] as const)('HSTS mode %s', async (hstsMode, expected) => {
    const response = await fetch(`${await start({ hstsMode })}/`);
    expect(response.headers.get('strict-transport-security')).toBe(expected);
  });

  it('HSTS is off by default', () => {
    expect(testConfig().hstsMode).toBe('off');
  });
});

describe('CORS', () => {
  const preflight = (base: string, origin: string) =>
    fetch(`${base}/api/media`, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization' },
    });

  it('answers a preflight from a listed origin without a token', async () => {
    const response = await preflight(await start(), DEV);
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(DEV);
    expect(response.headers.get('access-control-allow-methods')).toBe('GET,POST');
    expect(response.headers.get('access-control-allow-headers')).toBe('Authorization,Content-Type');
    expect(response.headers.get('vary')).toContain('Origin');
    expect(response.headers.has('access-control-allow-credentials')).toBe(false);
  });

  it.each([DEV, OWN])('allows requests from %s', async (origin) => {
    const response = await fetch(`${await start()}/api/me`, { headers: { ...bearer('alice'), Origin: origin } });
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe(origin);
    expect(response.headers.has('access-control-allow-credentials')).toBe(false);
  });

  it.each(['https://evil.example', 'null', 'http://127.0.0.1:5174', 'https://127.0.0.1:5173', `${DEV}.evil.example`])(
    'refuses %s, even with a valid token',
    async (origin) => {
      const base = await start();
      const actual = await fetch(`${base}/api/me`, { headers: { ...bearer('alice'), Origin: origin } });
      for (const response of [await preflight(base, origin), actual]) {
        expect(response.status).toBe(403);
        expect(response.headers.has('access-control-allow-origin')).toBe(false);
      }
    },
  );

  it('does not replace authentication', async () => {
    const response = await fetch(`${await start()}/api/me`, { headers: { Origin: DEV } });
    expect(response.status).toBe(401);
    expect(response.headers.get('access-control-allow-origin')).toBe(DEV);
  });
});
