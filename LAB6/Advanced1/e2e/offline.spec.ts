import { WEB_URL } from './fixtures/environment.ts';
import { card, cards, expect, readQueue, recordPosts, signIn, syncStatus, test, writePost } from './fixtures/test.ts';

test('a post written offline is sent once the browser is online again', async ({ context, page, backend, alice }) => {
  await signIn(page, alice);
  const requests = recordPosts(page);
  await context.setOffline(true);
  await writePost(page, 'Written offline');

  await expect(card(page, 'Pending Sync', 'Written offline')).toBeVisible();
  await expect(syncStatus(page)).toHaveText(
    'Pending Sync: 1 post. You are offline. They will be sent when the connection returns.',
  );
  const [queued, ...others] = await readQueue(page);
  expect(others).toEqual([]);
  expect(Object.keys(queued!).sort()).toEqual([
    'attempts',
    'clientRequestId',
    'createdAt',
    'lastError',
    'ownerUid',
    'payload',
    'state',
  ]);
  expect(queued).toMatchObject({ ownerUid: alice.uid, payload: { content: 'Written offline' } });
  expect(requests).toEqual([]);

  await context.setOffline(false);
  await expect(card(page, 'Posted', 'Written offline')).toBeVisible();
  await expect(syncStatus(page)).toHaveText('Everything is synced');
  expect((await backend.stored(alice)).records).toEqual([
    { clientRequestId: queued!.clientRequestId, content: 'Written offline' },
  ]);
  expect(await readQueue(page)).toEqual([]);
});

test('queued posts survive a reload and keep their identity', async ({ context, page, backend, alice }) => {
  await signIn(page, alice);
  await context.setOffline(true);
  await writePost(page, 'First');
  await writePost(page, 'Second');
  await expect(syncStatus(page)).toContainText('Pending Sync: 2 posts');
  const before = await readQueue(page);
  expect(before).toHaveLength(2);

  // There is no service worker, so the page itself can only load over a network. The API
  // stays unreachable instead, which keeps the posts unsent across the reload.
  await context.route(`${WEB_URL}/api/**`, (route) => route.abort('internetdisconnected'));
  await context.setOffline(false);
  await page.reload();

  await expect(card(page, 'Pending Sync', 'First')).toBeVisible();
  await expect(card(page, 'Pending Sync', 'Second')).toBeVisible();
  const identity = (records: Record<string, unknown>[]) =>
    records.map(({ clientRequestId, payload }) => ({ clientRequestId, payload }));
  expect(identity(await readQueue(page))).toEqual(identity(before));
  expect((await backend.stored(alice)).records).toEqual([]);

  await context.unroute(`${WEB_URL}/api/**`);
  await page.getByRole('button', { name: 'Retry now' }).click();

  await expect(card(page, 'Posted', 'First')).toBeVisible();
  await expect(card(page, 'Posted', 'Second')).toBeVisible();
  await expect(cards(page)).toHaveCount(2);
  const { records } = await backend.stored(alice);
  expect(records.map((record) => record.clientRequestId).sort()).toEqual(
    before.map((record) => record.clientRequestId).sort(),
  );
  await expect.poll(() => readQueue(page)).toEqual([]);
});
