import { expect, test as base } from '@playwright/test';
import type { APIRequestContext, BrowserContext, Page, Request, WebSocketRoute } from '@playwright/test';

const PASSWORD = 'correct-password';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
export const pngFile = { name: 'photo.png', mimeType: 'image/png', buffer: PNG };

export function idToken(email: string) {
  const segment = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const sub = `${email.split('@')[0]}-uid`;
  return `${segment({ alg: 'RS256' })}.${segment({ sub, user_id: sub, email, iat: now, exp: now + 3600 })}.e2e-signature`;
}

export interface Services {
  uploads: Request[];
  apiRequests: Request[];
  /** Raw monitoring payloads. */
  telemetry: string[];
  /** Console and page errors. A test must end with none, unless it clears the list. */
  problems: string[];
  /** Set a promise here to hold uploads back. */
  storage: { status: number; gate: Promise<void> };
}

/** Replaces Firebase Auth, Cloudinary, Pusher and Sentry for every page of a context. */
async function mockServices(context: BrowserContext, request: APIRequestContext): Promise<{ services: Services; stop: () => Promise<void> }> {
  const services: Services = { uploads: [], apiRequests: [], telemetry: [], problems: [], storage: { status: 200, gate: Promise.resolve() } };
  const sockets = new Set<WebSocketRoute>();

  context.on('page', (page) => {
    page.on('pageerror', (error) => services.problems.push(error.message));
    page.on('console', (message) => {
      if (['warning', 'error'].includes(message.type())) services.problems.push(message.text());
    });
  });
  context.on('request', (sent) => {
    if (sent.url().includes('/api/v2/')) services.apiRequests.push(sent);
  });

  await context.route('https://identitytoolkit.googleapis.com/**', async (route) => {
    const body = route.request().postDataJSON() as { email?: string; password?: string; idToken?: string };
    if (route.request().url().includes('accounts:lookup')) {
      const { sub, email } = JSON.parse(Buffer.from(body.idToken?.split('.')[1] ?? '', 'base64url').toString()) as Record<string, string>;
      return route.fulfill({ json: { users: [{ localId: sub, email }] } });
    }
    if (!body.email || body.password !== PASSWORD) {
      return route.fulfill({ status: 400, json: { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } } });
    }
    const user = { localId: `${body.email.split('@')[0]}-uid`, email: body.email };
    return route.fulfill({ json: { ...user, idToken: idToken(body.email), refreshToken: 'refresh', expiresIn: '3600' } });
  });
  await context.route('https://api.cloudinary.com/**', async (route) => {
    services.uploads.push(route.request());
    await services.storage.gate;
    await route.fulfill({ status: services.storage.status, headers: { 'Access-Control-Allow-Origin': '*' }, json: {} });
  });
  await context.route('https://res.cloudinary.com/**', (route) => route.fulfill({ contentType: 'image/png', body: PNG }));
  await context.route('http://sentry.invalid/**', async (route) => {
    services.telemetry.push(route.request().postDataBuffer()?.toString('utf8') ?? '');
    await route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } });
  });

  // Speaks the Pusher protocol to the real pusher-js client.
  await context.routeWebSocket(/\.pusher\.com/, (socket) => {
    const send = (event: string, data: unknown, channel?: string) => socket.send(JSON.stringify({ event, channel, data: JSON.stringify(data) }));
    socket.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as { event: string; data: { channel: string } };
      if (message.event !== 'pusher:subscribe') return;
      send('pusher_internal:subscription_succeeded', {}, message.data.channel);
      sockets.add(socket);
    });
    socket.onClose(() => sockets.delete(socket));
    send('pusher:connection_established', { socket_id: '1.1', activity_timeout: 120 });
  });

  // Passes on what the real Change Stream published, twice, because delivery is at least once.
  let from = ((await (await request.get('/e2e/deltas?from=0')).json()) as unknown[]).length;
  let isRunning = true;
  const forwarding = (async () => {
    while (isRunning) {
      const deltas = (await (await request.get(`/e2e/deltas?from=${from}`)).json()) as unknown[];
      from += deltas.length;
      for (const delta of [...deltas, ...deltas]) {
        const event = JSON.stringify({ event: 'delta', channel: 's3t-pulse', data: JSON.stringify(delta) });
        for (const socket of sockets) socket.send(event);
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  })();

  return {
    services,
    stop: async () => {
      isRunning = false;
      await forwarding;
    },
  };
}

interface Fixtures {
  services: Services;
  /** A second visitor with an own session. */
  visitor: { page: Page; services: Services };
}

export const test = base.extend<Fixtures>({
  services: [
    async ({ context, request }, use) => {
      const { services, stop } = await mockServices(context, request);
      await use(services);
      await stop();
      expect(services.problems, 'unexpected browser errors').toEqual([]);
    },
    { auto: true },
  ],
  visitor: async ({ browser, request }, use) => {
    const context = await browser.newContext();
    const { services, stop } = await mockServices(context, request);
    await use({ page: await context.newPage(), services });
    await stop();
    await context.close();
    expect(services.problems, 'unexpected browser errors of the visitor').toEqual([]);
  },
});
export { expect };

export async function openLive(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByText('Live. New posts and results appear on their own.')).toBeVisible();
}

export async function signIn(page: Page, name: string) {
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(`${name}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeFocused();
}
