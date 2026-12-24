import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { onTestFinished } from 'vitest';
import { createApp } from '../server/app.ts';
import { loadConfig, type Config } from '../server/config.ts';

// Fixed values for tests only. They give access to nothing outside this process.
export const TOKENS = {
  alice: 'test-only-alice-0123456789-abcdefghij',
  bob: 'test-only-bob-0123456789-abcdefghijkl',
  carol: 'test-only-carol-0123456789-abcdefghij',
};

export const bearer = (user: keyof typeof TOKENS) => ({ Authorization: `Bearer ${TOKENS[user]}` });

export function testConfig(overrides: Partial<Config> = {}): Config {
  const env = { API_USERS: `alice:editor:${TOKENS.alice},bob:editor:${TOKENS.bob},carol:viewer:${TOKENS.carol}` };
  return { ...loadConfig(env), ...overrides };
}

/** Serves an app on a free port until the current test finishes, and returns its base URL. */
export async function serve(app: Express = createApp(testConfig())): Promise<string> {
  const server = await new Promise<Server>((resolve, reject) => {
    const started = app.listen(0, '127.0.0.1', (error) => (error ? reject(error) : resolve(started)));
  });
  onTestFinished(
    () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  );
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
