import { expect, idToken, openLive, signIn, test } from './fixtures.ts';

test('follows a loss and its correction without loading the snapshot again', async ({ page, request, services }) => {
  await openLive(page, '/matchday');
  const streak = page.getByTestId('streak-count');
  await expect(streak).toHaveText('4');
  await expect(page.getByTestId('rank')).toHaveText('9th');
  const before = services.apiRequests.length;

  await request.post('/e2e/matchday/loss');
  await expect(streak).toHaveText('5');
  await expect(page.getByTestId('rank')).toHaveText('10th');
  await request.post('/e2e/matchday/correction');
  await expect(streak).toHaveText('0');
  await expect(page.getByTestId('rank')).toHaveText('9th');
  expect(services.apiRequests).toHaveLength(before);
});

test('stays responsive during a burst of 60 reactions', async ({ page, request, services }) => {
  await openLive(page, '/matchday');
  await signIn(page, 'fan');
  const before = services.apiRequests.length;
  const field = page.getByLabel('Your reaction');
  const headers = { Authorization: `Bearer ${idToken('burst@example.com')}` };
  const send = (index: number) =>
    request.post('/api/v2/reactions', { headers, data: { clientRequestId: crypto.randomUUID(), matchId: 'round-12', text: `Burst ${index}` } });
  const [statuses] = await Promise.all([
    Promise.all(Array.from({ length: 60 }, async (_, index) => (await send(index)).status())),
    // The user keeps typing while the feed changes.
    field.pressSequentially('Typed during the burst', { delay: 20 }),
  ]);
  expect(new Set(statuses)).toEqual(new Set([201]));
  await expect(field).toHaveValue('Typed during the burst');
  await expect(field).toBeFocused();

  await page.getByText('Telemetry').click();
  // At least 60: the fixture delivers each change twice.
  await expect.poll(async () => Number(await page.locator('.hud dd').first().textContent())).toBeGreaterThanOrEqual(60);
  // The feed shows the 30 newest reactions, each one once.
  const texts = await page.getByRole('list', { name: 'Fan reactions' }).locator('blockquote').allTextContents();
  expect(texts).toHaveLength(30);
  expect(new Set(texts).size).toBe(30);
  expect(services.apiRequests).toHaveLength(before);

  await page.getByRole('button', { name: 'Send reaction' }).click();
  await expect(page.getByText('Your reaction is published.')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Fan reactions' }).getByText('Typed during the burst')).toHaveCount(1);
});
