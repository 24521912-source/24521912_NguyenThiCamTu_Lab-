import { expect } from '@playwright/test';
import type { Page, Request, WebSocketRoute } from '@playwright/test';

/** Browser-side stand-ins for Firebase Auth, Cloudinary and Pusher. No live service is contacted. */

export const USER = { uid: 'e2e-user', email: 'tester@example.com', password: 'correct-password' };

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
export const pngFile = { name: 'photo.png', mimeType: 'image/png', buffer: PNG };

function idToken() {
  const segment = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: USER.uid, user_id: USER.uid, email: USER.email, iat: now, exp: now + 3600 };
  return `${segment({ alg: 'RS256' })}.${segment(claims)}.e2e-signature`;
}

export async function mockServices(page: Page) {
  const uploads: Request[] = [];
  const apiRequests: Request[] = [];
  const consoleProblems: string[] = [];
  const sockets = new Set<WebSocketRoute>();
  const storage = { status: 200, gate: Promise.resolve() };

  page.on('console', (message) => {
    if (['warning', 'error'].includes(message.type())) consoleProblems.push(message.text());
  });
  page.on('pageerror', (error) => consoleProblems.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('/api/v2/') && request.method() !== 'OPTIONS') apiRequests.push(request);
  });

  await page.route('https://identitytoolkit.googleapis.com/**', async (route) => {
    if (route.request().url().includes('accounts:lookup')) {
      await route.fulfill({ json: { users: [{ localId: USER.uid, email: USER.email }] } });
      return;
    }
    const body = route.request().postDataJSON() as { email?: string; password?: string };
    if (body.email !== USER.email || body.password !== USER.password) {
      await route.fulfill({ status: 400, json: { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } } });
      return;
    }
    await route.fulfill({
      json: { localId: USER.uid, email: USER.email, idToken: idToken(), refreshToken: 'refresh', expiresIn: '3600' },
    });
  });

  await page.route('https://api.cloudinary.com/**', async (route) => {
    uploads.push(route.request());
    await storage.gate;
    await route.fulfill({
      status: storage.status,
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: storage.status === 200 ? {} : { error: { message: 'rejected' } },
    });
  });
  await page.route('https://res.cloudinary.com/**', (route) => route.fulfill({ contentType: 'image/png', body: PNG }));

  // Speaks the Pusher protocol to the real pusher-js client.
  await page.routeWebSocket(/\.pusher\.com/, (socket) => {
    const send = (event: string, data: unknown, channel?: string) =>
      socket.send(JSON.stringify({ event, channel, data: JSON.stringify(data) }));
    socket.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as { event: string; data: { channel: string } };
      if (message.event === 'pusher:subscribe') {
        send('pusher_internal:subscription_succeeded', {}, message.data.channel);
        sockets.add(socket);
      }
    });
    socket.onClose(() => sockets.delete(socket));
    send('pusher:connection_established', { socket_id: '1.1', activity_timeout: 120 });
  });

  return {
    uploads,
    apiRequests,
    consoleProblems,
    storage,
    /** Delivers an event the way Pusher would, once the page is subscribed. */
    async publish(post: unknown) {
      await expect.poll(() => sockets.size).toBe(1);
      for (const socket of sockets) {
        socket.send(JSON.stringify({ event: 'inserted', channel: 'posts', data: JSON.stringify(post) }));
      }
    },
  };
}

export async function signIn(page: Page) {
  await page.getByLabel('Email').fill(USER.email);
  await page.getByLabel('Password').fill(USER.password);
  await page.getByLabel('Password').press('Enter');
  await expect(page.getByRole('heading', { name: 'Submit evidence' })).toBeVisible();
}

export async function submitEvidence(page: Page, caption: string) {
  await page.getByLabel('Image').setInputFiles(pngFile);
  await page.getByLabel('Caption').fill(caption);
  await page.getByRole('button', { name: 'Publish evidence' }).click();
}
