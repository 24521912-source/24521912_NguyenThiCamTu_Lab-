import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../server/config.ts';

const token = () => randomBytes(32).toString('base64url');
const valid = () => ({ API_USERS: `alice:editor:${token()},carol:viewer:${token()}` });

describe('loadConfig', () => {
  it('applies local defaults', () => {
    const config = loadConfig(valid());
    expect(config).toMatchObject({ host: '127.0.0.1', port: 4640, corsOrigins: [], hstsMode: 'off' });
    expect(config.users.map(({ id, role }) => ({ id, role }))).toEqual([
      { id: 'alice', role: 'editor' },
      { id: 'carol', role: 'viewer' },
    ]);
  });

  const shared = token();
  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['short token', 'alice:editor:abc123'],
    ['repeated characters', `alice:editor:${'a'.repeat(40)}`],
    ['unknown role', `alice:admin:${token()}`],
    ['duplicate user', `alice:editor:${token()},alice:viewer:${token()}`],
    ['duplicate token', `alice:editor:${shared},bob:editor:${shared}`],
  ])('rejects API_USERS: %s', (_name, API_USERS) => {
    expect(() => loadConfig({ API_USERS })).toThrow(/API_USERS/);
  });

  it('rejects the placeholders of .env.example', () => {
    expect(() => loadConfig(parseEnv(readFileSync('.env.example', 'utf8')))).toThrow(/API_USERS/);
  });

  it('never prints a rejected token', () => {
    const weak = 'weak-secret-value';
    expect(() => loadConfig({ API_USERS: `alice:editor:${weak}` })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(weak) as string }),
    );
  });

  it.each(['*', 'https://*.example.com', 'null', 'https://app.example.com/', 'https://app.example.com/path', 'http://app.example.com', 'ftp://localhost'])(
    'rejects origin %s',
    (origin) => {
      expect(() => loadConfig({ ...valid(), CORS_ORIGINS: origin })).toThrow(/CORS_ORIGINS/);
      expect(() => loadConfig({ ...valid(), PUBLIC_ORIGIN: origin })).toThrow(/PUBLIC_ORIGIN/);
    },
  );

  it('accepts exact origins', () => {
    const config = loadConfig({ ...valid(), CORS_ORIGINS: 'http://localhost:5640, https://app.example.com' });
    expect(config.corsOrigins).toEqual(['http://localhost:5640', 'https://app.example.com']);
  });

  it('allows HSTS only with an https origin', () => {
    expect(() => loadConfig({ ...valid(), HSTS_MODE: 'basic' })).toThrow(/HSTS_MODE/);
    expect(loadConfig({ ...valid(), HSTS_MODE: 'preload', PUBLIC_ORIGIN: 'https://app.example.com' }).hstsMode).toBe('preload');
  });
});
