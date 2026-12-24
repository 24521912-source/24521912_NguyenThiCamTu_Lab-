import { randomUUID } from 'node:crypto';

import { card, cards, expect, recordPosts, signIn, syncStatus, test, writePost } from './fixtures/test.ts';

// Events come from the deterministic local fixture, not from the real Pusher service.

test('events that follow the response, even repeatedly, change nothing', async ({ page, backend, pusher, alice }) => {
  await signIn(page, alice);
  await writePost(page, 'Hello');
  await expect(card(page, 'Posted', 'Hello')).toBeVisible();

  const [event] = (await backend.stored(alice)).events;
  for (let i = 0; i < 3; i += 1) pusher.emit('post.inserted', event!);
  // A later event proves that the repeated ones have been processed.
  pusher.emit('post.inserted', { ...event!, id: 'later', clientRequestId: randomUUID(), content: 'Later' });

  await expect(card(page, 'Posted', 'Later')).toBeVisible();
  await expect(card(page, 'Posted', 'Hello')).toHaveCount(1);
  await expect(cards(page)).toHaveCount(2);
});

test('an event that arrives before the response confirms the pending post', async ({
  page,
  backend,
  pusher,
  alice,
}) => {
  await signIn(page, alice);
  const release = Promise.withResolvers<void>();
  await page.route('**/api/posts', async (route) => {
    const response = await route.fetch();
    await release.promise;
    await route.fulfill({ response });
  });

  await writePost(page, 'Hello');
  await expect(card(page, 'Pending Sync', 'Hello')).toBeVisible();
  await expect.poll(async () => (await backend.stored(alice)).events).toHaveLength(1);

  pusher.emit('post.inserted', (await backend.stored(alice)).events[0]!);
  await expect(card(page, 'Posted', 'Hello')).toBeVisible();
  await expect(cards(page)).toHaveCount(1);

  const response = page.waitForResponse('**/api/posts');
  release.resolve();
  await response;
  await expect(syncStatus(page)).toHaveText('Everything is synced');
  await expect(cards(page)).toHaveCount(1);
});

test('change events are applied by revision, not by arrival', async ({ page, backend, pusher, alice }) => {
  await signIn(page, alice);
  await writePost(page, 'Version 1');
  await expect(card(page, 'Posted', 'Version 1')).toBeVisible();
  const [post] = (await backend.stored(alice)).events;

  pusher.emit('post.changed', { ...post!, revision: 3, content: 'Version 3' });
  pusher.emit('post.changed', { ...post!, revision: 2, content: 'Version 2' });
  pusher.emit('post.inserted', { ...post!, id: 'later', clientRequestId: randomUUID(), content: 'Later' });

  await expect(card(page, 'Posted', 'Later')).toBeVisible();
  await expect(card(page, 'Posted', 'Version 3')).toBeVisible();
  await expect(cards(page)).toHaveCount(2);
});

test('a timeout after the server stored the post is replayed without a second record', async ({
  page,
  backend,
  alice,
}) => {
  await signIn(page, alice);
  const requests = recordPosts(page);
  const statuses: number[] = [];
  await page.route('**/api/posts', async (route) => {
    const response = await route.fetch();
    statuses.push(response.status());
    // The first answer never reaches the page, whose own 10-second timeout has to end the wait.
    if (statuses.length > 1) await route.fulfill({ response });
  });

  await writePost(page, 'Lost answer');
  await expect.poll(async () => (await backend.stored(alice)).records).toHaveLength(1);
  await expect(card(page, 'Pending Sync', 'Lost answer')).toBeVisible();
  await expect(syncStatus(page)).toContainText('Trying again soon', { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Your posts (0)' })).toBeVisible();

  await expect(card(page, 'Posted', 'Lost answer')).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
  expect(statuses).toEqual([201, 200]);
  expect(requests[1]).toEqual(requests[0]);
  expect((await backend.stored(alice)).records).toEqual([requests[0]]);
});

test('a reconnect loads posts whose events were missed', async ({ page, backend, pusher, alice }) => {
  await signIn(page, alice);
  // Stored by another device; its event is never delivered here.
  await backend.post(alice, { clientRequestId: randomUUID(), content: 'From another device' });
  await expect(cards(page)).toHaveCount(0);

  await pusher.disconnect();
  await expect(card(page, 'Posted', 'From another device')).toBeVisible();
});
