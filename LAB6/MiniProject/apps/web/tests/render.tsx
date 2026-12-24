import type { Snapshot } from '@s3t/contracts';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';

import { App } from '../src/App.tsx';
import { snapshot } from './fixtures.ts';
import { setUser } from './mocks.ts';

type Route = (request: { method: string; body: unknown; headers: Headers }) => Response | Promise<Response>;
export const json = (body: unknown, status = 200) => Response.json(body, { status });

/** Renders the whole app at `path` with a fake API. Routes are keyed as "METHOD /path". */
export function renderApp(path = '/', { data = {}, user = null, routes = {} }: { data?: Partial<Snapshot>; user?: string | null; routes?: Record<string, Route> } = {}) {
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'test');
  vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'test.example');
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'test');
  vi.stubEnv('VITE_FIREBASE_APP_ID', 'test');
  const allRoutes: Record<string, Route> = {
    'GET /api/v2/snapshot': () => json(snapshot(data)),
    'GET /api/v2/me': ({ headers }) => json({ uid: 'x', role: headers.get('Authorization') === 'Bearer mod-token' ? 'moderator' : 'member' }),
    ...routes,
  };
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const route = allRoutes[`${method} ${url}`];
    if (!route) return json({ error: `No test route for ${method} ${url}` }, 404);
    return route({ method, headers: new Headers(init.headers), body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined });
  });
  vi.stubGlobal('fetch', fetchMock);
  setUser(user);

  return {
    fetchMock,
    ...render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    ),
  };
}
