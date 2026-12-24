import { expect, expectedText, outputText, setStream, signIn, streamStatus, test } from './fixtures.ts';

test.beforeEach(({ page }) => signIn(page));

for (const mode of ['Batched', 'Baseline'] as const) {
  test(`${mode}: shows the complete text in order and as plain text`, async ({ page }) => {
    await setStream(page, { tokens: 400, rate: 1000, mode });
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(streamStatus(page)).toHaveText('Complete: 400 tokens');
    expect(await outputText(page)).toBe(expectedText(400));
    await expect(page.getByText('<b>markup</b>').first()).toBeVisible();
    await expect(page.locator('.output b')).toHaveCount(0);
  });

  test(`${mode}: a rapid restart leaves no text of the earlier runs`, async ({ page }) => {
    await setStream(page, { tokens: 300, rate: 500, mode });
    const start = page.getByRole('button', { name: /^(Start|Restart)$/ });
    for (let run = 0; run < 6; run += 1) {
      await start.click();
      await page.waitForTimeout(40);
    }
    await expect(streamStatus(page)).toHaveText('Complete: 300 tokens');
    expect(await outputText(page)).toBe(expectedText(300));
  });
}

test('an error keeps the received text and is announced', async ({ page }) => {
  await setStream(page, { tokens: 200, rate: 1000 });
  await page.getByLabel('Fail halfway').check();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(streamStatus(page)).toHaveText('Failed after 100 tokens');
  await expect(page.getByRole('alert').filter({ hasText: 'The synthetic source failed on request' })).toBeVisible();
  expect(await outputText(page)).toBe(expectedText(100));

  await page.getByLabel('Fail halfway').uncheck();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(streamStatus(page)).toHaveText('Complete: 200 tokens');
  await expect(page.getByText('The synthetic source failed on request')).toHaveCount(0);
});

test('Stop ends the stream and keeps the focus', async ({ page }) => {
  await setStream(page, { tokens: 5000, rate: 200 });
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(async () => (await outputText(page)).length).toBeGreaterThan(50);
  const stop = page.getByRole('button', { name: 'Stop' });
  await stop.click();
  await expect(streamStatus(page)).toHaveText('Stopped');
  await expect(stop).toBeFocused();
  const text = await outputText(page);
  expect(expectedText(5000).startsWith(text)).toBe(true);
  await page.waitForTimeout(300);
  expect(await outputText(page)).toBe(text);
});

test('typing stays correct while tokens arrive quickly', async ({ page }) => {
  await setStream(page, { tokens: 4000, rate: 2000 });
  await page.getByRole('button', { name: 'Start' }).click();
  const draft = page.getByLabel('Draft your next message');
  await draft.click();
  const message = 'This was typed while the response was streaming.';
  await page.keyboard.type(message, { delay: 15 });
  await expect(streamStatus(page)).toHaveText('Streaming…');
  await expect(draft).toHaveValue(message);
  await expect(streamStatus(page)).toHaveText('Complete: 4000 tokens');
  await expect(draft).toBeFocused();
  expect(await outputText(page)).toBe(expectedText(4000));
});

test('signing out during a stream closes the connection', async ({ page }) => {
  await setStream(page, { tokens: 5000, rate: 200 });
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(async () => (await outputText(page)).length).toBeGreaterThan(50);
  const closed = page.waitForEvent('requestfailed', (request) => request.url().includes('/api/stream'));
  await page.getByRole('button', { name: 'Sign out' }).click();
  await closed;
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeFocused();
});
