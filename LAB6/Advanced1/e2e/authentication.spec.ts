import { randomUUID } from 'node:crypto';

import { API_URL } from './fixtures/environment.ts';
import { card, cards, expect, recordPosts, signIn, syncStatus, test, writePost } from './fixtures/test.ts';

test('the API protects records and channels by verified identity', async ({ request, backend, alice }) => {
  const bob = await backend.createAccount('bob');
  const clientRequestId = randomUUID();
  await backend.post(alice, { clientRequestId, content: 'Only for Alice' });

  expect((await request.get(`${API_URL}/api/posts`)).status()).toBe(401);
  expect((await backend.post({ ...alice, token: 'forged' }, { clientRequestId, content: 'x' })).status()).toBe(401);

  const headers = { Authorization: `Bearer ${bob.token}` };
  expect(await (await request.get(`${API_URL}/api/posts`, { headers })).json()).toEqual([]);
  const channel = await request.post(`${API_URL}/api/realtime/auth`, {
    headers,
    data: { socket_id: '1.1', channel_name: `private-user-${alice.uid}` },
  });
  expect(channel.status()).toBe(403);
});

test('queued posts stay with their account when the user changes', async ({ page, backend, alice }) => {
  const bob = await backend.createAccount('bob');
  await signIn(page, alice);
  await writePost(page, 'Posted by Alice');
  await expect(card(page, 'Posted', 'Posted by Alice')).toBeVisible();

  await page.route('**/api/posts', (route) =>
    route.request().method() === 'POST' ? route.abort('connectionreset') : route.continue(),
  );
  await writePost(page, 'Queued by Alice');
  await expect(syncStatus(page)).toContainText('Pending Sync: 1 post');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(cards(page)).toHaveCount(0);
  await page.unroute('**/api/posts');

  const sentAsBob = recordPosts(page);
  await signIn(page, bob);
  await expect(page.getByText('Nothing here yet')).toBeVisible();
  await expect(syncStatus(page)).toHaveText('Everything is synced');
  await expect(cards(page)).toHaveCount(0);
  expect(sentAsBob).toEqual([]);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, alice);
  await expect(card(page, 'Posted', 'Queued by Alice')).toBeVisible();
  expect((await backend.stored(alice)).records).toHaveLength(2);
  expect((await backend.stored(bob)).records).toEqual([]);
});

test('an expired session pauses the queue until the token is renewed', async ({ page, backend, alice }) => {
  await signIn(page, alice);
  const requests = recordPosts(page);
  await backend.expireSessions(alice);

  await writePost(page, 'After expiry');
  await expect(syncStatus(page)).toContainText('Your session has expired');
  await expect(card(page, 'Pending Sync', 'After expiry')).toBeVisible();

  // Neither the online event nor time may send it with the expired token again.
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  // Emulator tokens issued within one second are identical, so a new one needs a new second.
  await page.waitForTimeout(1_500);
  expect(requests).toHaveLength(1);

  await page.getByRole('button', { name: 'Retry now' }).click();
  await expect(card(page, 'Posted', 'After expiry')).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[1]).toEqual(requests[0]);
  expect((await backend.stored(alice)).records).toHaveLength(1);
});
