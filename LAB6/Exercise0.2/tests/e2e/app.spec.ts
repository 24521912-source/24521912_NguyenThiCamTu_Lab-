import { expect, test } from '@playwright/test';

test('renders the mock feed without console errors and toggles a like by keyboard', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Social Feed' })).toBeVisible();
  const posts = page.getByRole('list', { name: 'Posts' }).getByRole('article');
  await expect(posts).toHaveCount(2);
  await expect(posts.first().getByRole('heading')).toHaveText('mock_bao');

  const like = page.getByRole('button', { name: 'Like post by mock_bao' });
  await like.focus();
  await page.keyboard.press('Enter');
  await expect(like).toHaveAttribute('aria-pressed', 'true');

  expect(errors).toEqual([]);
});
