import type { Page } from '@playwright/test';

import { expect, idToken, openLive, pngFile, signIn, test } from './fixtures.ts';

async function publish(page: Page, caption: string) {
  await page.getByLabel('Image', { exact: true }).setInputFiles(pngFile);
  await page.getByLabel('Image description').fill('A test picture');
  await page.getByLabel('Caption').fill(caption);
  await page.getByRole('button', { name: 'Publish evidence' }).click();
}

test('reads incident stories with the keyboard only', async ({ page }) => {
  await openLive(page, '/');
  const stories = page.getByRole('region', { name: 'Incident stories' }).getByRole('listitem').getByRole('button');
  await stories.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(stories.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Incident story' });
  await expect(dialog).toContainText('Story 2 of 5');
  await dialog.getByRole('button', { name: 'Next' }).press('Enter');
  await expect(dialog).toContainText('Story 3 of 5');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(stories.nth(1)).toBeFocused();
});

test('publishes evidence, shows it once and updates another visitor', async ({ page, services, visitor }) => {
  await openLive(page, '/');
  await openLive(visitor.page, '/');
  await signIn(page, 'alice');

  let openGate = () => {};
  services.storage.gate = new Promise((resolve) => (openGate = resolve));
  await publish(page, 'Seen near the library');
  await expect(page.getByRole('progressbar', { name: 'Upload progress' })).toBeVisible();
  const requestsBefore = visitor.services.apiRequests.length;
  openGate();
  await expect(page.getByText('Your evidence is published.')).toBeVisible();

  for (const target of [page, visitor.page]) await expect(target.getByRole('article', { name: 'alice' })).toHaveCount(1);
  expect(visitor.services.apiRequests).toHaveLength(requestsBefore);

  // The file went straight to storage. The API received only JSON.
  expect(services.uploads).toHaveLength(1);
  expect(services.uploads[0]?.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/);
  const mutations = services.apiRequests.filter((request) => request.method() === 'POST');
  expect(mutations.map((request) => request.headers()['content-type'])).toEqual(['application/json', 'application/json']);

  await visitor.page.reload();
  await signIn(visitor.page, 'mod');
  await visitor.page.getByRole('article', { name: 'alice' }).getByRole('button', { name: 'Verified' }).click();
  await expect(page.getByRole('article', { name: 'alice' })).toContainText('Verified by a moderator');

  await page.getByRole('button', { name: 'Delete the post by alice' }).click();
  await page.getByRole('button', { name: 'Delete post' }).click();
  for (const target of [page, visitor.page]) await expect(target.getByRole('article', { name: 'alice' })).toHaveCount(0);
});

test('keeps the form after storage rejects a file and publishes nothing', async ({ page, services }) => {
  await openLive(page, '/');
  await signIn(page, 'alice');
  services.storage.status = 400;
  await publish(page, 'Never published');
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Caption')).toHaveValue('Never published');
  expect(services.apiRequests.filter((request) => request.url().endsWith('/posts'))).toEqual([]);
  expect(services.problems.splice(0).every((problem) => problem.includes('400'))).toBe(true);
});

test('counts a signature live and only once per account', async ({ page, visitor }) => {
  await openLive(page, '/');
  await openLive(visitor.page, '/');
  const count = async (target: Page) => Number(await target.getByTestId('petition-count').textContent());
  const before = await count(page);
  await signIn(page, 'signer');
  const sign = page.getByRole('button', { name: 'Add demo signature' });
  await sign.click();
  await expect(page.getByText('Your demo signature is counted.')).toBeVisible();
  await sign.click();
  await expect(page.getByText('You have already signed. The count did not change.')).toBeVisible();
  for (const target of [page, visitor.page]) await expect.poll(() => count(target)).toBe(before + 1);
});

test('opens a dossier directly, survives a reload and explains an unknown one', async ({ page, services }) => {
  await openLive(page, '/dossier/library-staircase');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Loose handrail in the library' })).toBeVisible();
  await expect(page.getByText('Demo dossier. Its incident, times and pictures are invented.')).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.goto('/dossier/unknown');
  await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible();
  expect(services.problems.splice(0)).toHaveLength(1);
});

test('plays the demo reel from the keyboard', async ({ page }) => {
  await openLive(page, '/reels');
  const video = page.locator('video');
  const time = () => video.evaluate((element: HTMLVideoElement) => element.currentTime);
  await video.focus();
  await page.keyboard.press('Space');
  await expect.poll(time).toBeGreaterThan(0.5);
  await page.keyboard.press('Space');
  expect(await video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
});

test('the API refuses missing, forged and insufficient credentials', async ({ request }) => {
  const token = idToken('alice@example.com');
  for (const path of ['media/sign', 'posts', 'reels', 'reactions', 'petition/sign']) {
    expect((await request.post(`/api/v2/${path}`, { data: {} })).status()).toBe(401);
    expect((await request.post(`/api/v2/${path}`, { data: {}, headers: { Authorization: `Bearer ${token}x` } })).status()).toBe(401);
  }
  const moderation = await request.patch('/api/v2/posts/000000000000000000000000', {
    data: { verification: 'verified' },
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(moderation.status()).toBe(403);
});
