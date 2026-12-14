import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

function trackConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('mock realtime events prepend once, ignore malformed payloads and never refetch', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  let feedLoads = 0;
  page.on('request', (request) => {
    if (request.method() === 'GET' && request.url().endsWith('/api/posts')) feedLoads += 1;
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mock mode' })).toBeVisible();

  const posts = page.getByRole('list', { name: 'Posts' }).getByRole('article');
  await expect(posts).toHaveCount(2);
  const loadsAfterStartup = feedLoads;

  await page.getByRole('button', { name: 'Simulate incoming post' }).click();
  await expect(posts).toHaveCount(3);
  await expect(posts.first()).toContainText('Simulated realtime post');

  await page.getByRole('button', { name: 'Resend last event' }).click();
  await page.getByRole('button', { name: 'Send malformed event' }).click();
  await page.getByRole('button', { name: 'Resend last event' }).click();
  await expect(posts).toHaveCount(3);

  await page.getByRole('button', { name: 'Simulate incoming post' }).click();
  await expect(posts).toHaveCount(4);

  expect(feedLoads).toBe(loadsAfterStartup);
  expect(errors).toEqual([]);
});

test('invalid input is rejected in the browser without sending a request', async ({ page }) => {
  let uploads = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST') uploads += 1;
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Publish post' }).click();

  await expect(page.getByLabel('Caption')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Caption is required.')).toBeVisible();
  await expect(page.getByText('Choose an image to upload.')).toBeVisible();
  expect(uploads).toBe(0);
});

test('an upload failure is reported and the form stays usable by keyboard', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await page.route('**/api/posts', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 500, json: { message: 'Storage is unavailable.' } })
      : route.fallback(),
  );

  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Posts' }).getByRole('article')).toHaveCount(2);

  await page.getByLabel('Caption').fill('This upload will fail');
  await page.getByLabel('Image').setInputFiles({
    name: 'pixel.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64'),
  });
  await page.getByRole('button', { name: 'Publish post' }).focus();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('alert')).toHaveText('Storage is unavailable.');
  await expect(page.getByLabel('Caption')).toHaveValue('This upload will fail');
  await expect(page.getByRole('button', { name: 'Publish post' })).toBeEnabled();
  await expect(page.getByRole('list', { name: 'Posts' }).getByRole('article')).toHaveCount(2);

  // The browser logs the failed 500 resource load itself; anything else is unexpected.
  expect(errors.filter((text) => !text.includes('status of 500'))).toEqual([]);
});
