import { createApp } from '../app.js';
import type { AppDeps } from '../app.js';

/** Fake identity provider: `alice-token` proves alice-uid, anything unknown is rejected. */
export const verifyToken: AppDeps['verifyToken'] = async (token) => {
  const name = /^(alice|bob)-token$/.exec(token)?.[1];
  if (!name) throw new Error('invalid token');
  return { uid: `${name}-uid`, username: name };
};

export function createTestApp(deps: Partial<AppDeps> = {}) {
  return createApp({ clientOrigin: 'http://localhost:5173', verifyToken, media: null, ...deps });
}
