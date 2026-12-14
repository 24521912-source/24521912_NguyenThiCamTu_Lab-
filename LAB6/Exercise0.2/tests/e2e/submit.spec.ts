import { expect, test } from '@playwright/test';

// 1x1 transparent PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

test('publishes a post with native multipart FormData through the mock API', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Posts' }).getByRole('article')).toHaveCount(2);

  await page.getByLabel('Caption').fill('Hello from Playwright');
  await page.getByLabel('Image').setInputFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: PNG });

  const requestPromise = page.waitForRequest((req) => req.url().endsWith('/api/posts') && req.method() === 'POST');
  await page.getByRole('button', { name: 'Publish post' }).click();
  const request = await requestPromise;

  expect(request.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/);
  await expect(page.getByRole('status')).toHaveText('Post published.');

  const posts = page.getByRole('list', { name: 'Posts' }).getByRole('article');
  await expect(posts).toHaveCount(3);
  await expect(posts.first()).toContainText('Hello from Playwright');
  await expect(posts.first().getByRole('img')).toHaveJSProperty('naturalWidth', 1);
});
