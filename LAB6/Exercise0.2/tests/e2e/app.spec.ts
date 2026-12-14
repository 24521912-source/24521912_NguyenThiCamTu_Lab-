import { expect, test } from '@playwright/test';

test('mounts the application without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Social Feed' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
