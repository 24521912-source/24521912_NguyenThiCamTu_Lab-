import { randomUUID } from 'node:crypto';

import { card, cards, expect, readQueue, recordPosts, signIn, syncStatus, test, writePost } from './fixtures/test.ts';

test('a double click creates one request, one record and one card', async ({ page, backend, alice }) => {
  await signIn(page, alice);
  const requests = recordPosts(page);

  await page.getByLabel('New post').fill('Hello');
  await page.getByRole('button', { name: 'Post', exact: true }).dblclick();

  await expect(card(page, 'Posted', 'Hello')).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Your posts (1)' })).toBeVisible();
  expect(requests).toHaveLength(1);
  expect((await backend.stored(alice)).records).toEqual(requests);
});

test('posting the same text twice on purpose creates two posts', async ({ page, backend, alice }) => {
  await signIn(page, alice);
  await writePost(page, 'Again');
  await writePost(page, 'Again');

  await expect(card(page, 'Posted', 'Again')).toHaveCount(2);
  expect((await backend.stored(alice)).records).toHaveLength(2);
});

test('two tabs that replay the same queued post create one record', async ({ context, page, backend, alice }) => {
  await signIn(page, alice);
  const otherTab = await context.newPage();
  await otherTab.goto('/');
  await expect(otherTab.getByText('Live updates are on.')).toBeVisible();

  await context.setOffline(true);
  await writePost(page, 'From one tab');
  await expect(syncStatus(page)).toContainText('You are offline');

  // Hold the first request until the second tab has sent the same one, then let both go.
  const statuses: number[] = [];
  const bothSent = Promise.withResolvers<void>();
  let waiting = 0;
  await context.route('**/api/posts', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    waiting += 1;
    if (waiting === 2) bothSent.resolve();
    await bothSent.promise;
    const response = await route.fetch();
    statuses.push(response.status());
    return route.fulfill({ response });
  });
  await context.setOffline(false);

  for (const tab of [page, otherTab]) {
    await expect(card(tab, 'Posted', 'From one tab')).toBeVisible();
    await expect(cards(tab)).toHaveCount(1);
  }
  expect(statuses.sort()).toEqual([200, 201]);
  const { records, events } = await backend.stored(alice);
  expect(records).toHaveLength(1);
  expect(events).toHaveLength(1);
  await expect.poll(() => readQueue(page)).toEqual([]);
});

test('a permanent rejection is shown, survives a reload and is not sent again', async ({ page, backend, alice }) => {
  // The request ID already belongs to a different post, so the real API answers 409.
  const clientRequestId = randomUUID();
  expect((await backend.post(alice, { clientRequestId, content: 'Original' })).status()).toBe(201);
  expect((await backend.post(alice, { clientRequestId, content: 'Other' })).status()).toBe(409);

  await signIn(page, alice);
  await expect(card(page, 'Posted', 'Original')).toBeVisible();
  // Forget the original in this page, as if it were older than the loaded part of the feed.
  await page.route('**/api/posts', (route) =>
    route.request().method() === 'GET' ? route.fulfill({ json: [] }) : route.continue(),
  );
  await page.addInitScript((id) => {
    crypto.randomUUID = () => id as ReturnType<Crypto['randomUUID']>;
  }, clientRequestId);
  await page.reload();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
  const requests = recordPosts(page);

  await writePost(page, 'Conflicting');
  const failed = card(page, 'Not posted', 'Conflicting');
  await expect(failed).toContainText('already used for a different post');
  await expect(page.getByRole('heading', { name: 'Your posts (0)' })).toBeVisible();

  await page.reload();
  await expect(failed).toBeVisible();
  await failed.getByRole('button', { name: 'Dismiss' }).click();
  await expect(cards(page)).toHaveCount(0);

  expect(requests).toHaveLength(1);
  expect((await backend.stored(alice)).records).toEqual([{ clientRequestId, content: 'Original' }]);
});
