import { randomUUID } from 'node:crypto';

import { test as base, expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import { AUTH_EMULATOR, PUSHER } from './environment.ts';
import { installMockPusher } from './mockPusher.ts';

const PASSWORD = 'e2e-password';

interface Account {
  id: string;
  email: string;
  token: string;
}

async function createAccount(request: APIRequestContext): Promise<Account> {
  const email = `${randomUUID()}@example.com`;
  const response = await request.post(
    `http://${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=e2e`,
    { data: { email, password: PASSWORD, returnSecureToken: true } },
  );
  const { idToken: token } = (await response.json()) as { idToken: string };
  const me = await request.get('/api/me', { headers: { Authorization: `Bearer ${token}` } });
  return { id: ((await me.json()) as { id: string }).id, email, token };
}

async function send(request: APIRequestContext, account: Account, path: string, data: object) {
  const response = await request.post(path, { data, headers: { Authorization: `Bearer ${account.token}` } });
  expect(response.ok()).toBe(true);
  return (await response.json()) as { id: string };
}
const post = (request: APIRequestContext, account: Account, text: string) =>
  send(request, account, '/api/content/posts', { clientRequestId: randomUUID(), text });

async function signIn(page: Page, account: Account) {
  await page.goto('/');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('status')).toHaveText('Live updates are on.');
}

const card = (page: Page, text: string) => page.getByRole('article').filter({ hasText: text });

const test = base.extend<{ pusher: Awaited<ReturnType<typeof installMockPusher>>; alice: Account; bob: Account }>({
  pusher: [
    async ({ context }, use) => {
      const pusher = await installMockPusher(context);
      await use(pusher);
      pusher.stop();
    },
    { auto: true },
  ],
  alice: async ({ request }, use) => use(await createAccount(request)),
  bob: async ({ request }, use) => use(await createAccount(request)),
});

test('loads the stored feed and shows a new MongoDB document live (mock Pusher)', async ({ page, request, alice, bob }) => {
  await post(request, bob, 'Stored before');
  await signIn(page, alice);
  await expect(card(page, 'Stored before')).toHaveCount(1);

  await post(request, bob, 'Written later');
  await expect(card(page, 'Written later')).toHaveCount(1);
  await expect(page.getByRole('article').first()).toContainText('Written later');

  await send(request, bob, '/api/content/streaks', {
    clientRequestId: randomUUID(),
    team: 'Example FC',
    losses: 4,
    note: 'Again',
  });
  await expect(card(page, 'Example FC: 4 losses in a row')).toHaveCount(1);
});

test('shows an own post once, also when its event is repeated (mock Pusher)', async ({ page, pusher, alice }) => {
  await signIn(page, alice);
  const text = `Mine ${randomUUID()}`;
  await page.getByLabel('New post').fill(text);
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(card(page, text)).toHaveCount(1);
  await expect(page.getByLabel('New post')).toHaveValue('');

  // Give the Change Stream event time to arrive, then deliver it twice more.
  await page.waitForTimeout(1_000);
  pusher.repeatLast();
  pusher.repeatLast();
  await page.waitForTimeout(300);
  await expect(card(page, text)).toHaveCount(1);
});

test('removes hidden content from an open page and brings it back (mock Pusher)', async ({ page, request, alice, bob }) => {
  const text = `Reviewed ${randomUUID()}`;
  const { id: targetId } = await post(request, bob, text);
  await request.post(`/__test__/moderators/${bob.id}`);
  const decide = (action: string) =>
    send(request, bob, '/api/moderation/actions', { operationId: randomUUID(), kind: 'posts', targetId, action, reason: 'other' });

  await signIn(page, alice);
  await expect(card(page, text)).toHaveCount(1);
  await decide('hide');
  await expect(card(page, text)).toHaveCount(0);
  await decide('restore');
  await expect(card(page, text)).toHaveCount(1);
});

test('loads what it missed after a lost connection (mock Pusher)', async ({ page, request, pusher, alice, bob }) => {
  await signIn(page, alice);
  const text = `Missed ${randomUUID()}`;
  await page.route('**/api/realtime/auth', async (route) => {
    // Written while nobody is subscribed, so no event can deliver it.
    await post(request, bob, text);
    await page.waitForTimeout(500);
    await route.continue();
  });
  await pusher.disconnect();
  await expect(card(page, text)).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveText('Live updates are on.');
});

test('renders user content as text', async ({ page, request, alice, bob }) => {
  const text = `<img src=x onerror="document.title='hacked'"> ${randomUUID()}`;
  await post(request, bob, text);
  await signIn(page, alice);
  await expect(card(page, text)).toHaveCount(1);
  await expect(page.locator('#feed img')).toHaveCount(0);
  await expect(page).toHaveTitle('Polyglot Feed');
});

test('gives the browser only public configuration', async ({ page, request, alice }) => {
  const bodies: string[] = [];
  page.on('response', async (response) => bodies.push(await response.text().catch(() => '')));
  await signIn(page, alice);

  const config = (await (await request.get('/api/config')).json()) as object;
  expect(config).toEqual({
    signInUrl: expect.stringContaining('accounts:signInWithPassword'),
    pusher: { key: PUSHER.key, cluster: PUSHER.cluster },
  });
  expect(bodies.length).toBeGreaterThan(3);
  expect(bodies.join('\n')).not.toContain(PUSHER.secret);
});

test('refuses a wrong password and an unauthenticated feed request', async ({ page, request, alice }) => {
  await page.goto('/');
  await page.getByLabel('Email').fill(alice.email);
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Sign-in failed. Check the email and the password.');
  expect((await request.get('/api/feed')).status()).toBe(401);
});
