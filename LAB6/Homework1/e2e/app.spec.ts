import { expect, test } from '@playwright/test';

import { mockServices, pngFile, signIn, submitEvidence } from './mocks.ts';

test('reads the feed and stories with the keyboard only', async ({ page }) => {
  const { consoleProblems } = await mockServices(page);
  await page.goto('/');
  await expect(page.getByText('Sample post from the test database').last()).toBeVisible();

  await page.getByRole('button', { name: /Loose handrail/ }).focus();
  await page.keyboard.press('ArrowRight');
  const story = page.getByRole('button', { name: /Flooded underpass/ });
  await expect(story).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Flooded underpass' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Dark footpath' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(story).toBeFocused();

  const like = page.getByRole('button', { name: 'Like post by seed_member' });
  await like.focus();
  await page.keyboard.press('Space');
  await expect(like).toHaveAttribute('aria-pressed', 'true');

  expect(consoleProblems).toEqual([]);
});

test('has no horizontal overflow and full-size touch targets on a phone', async ({ page }) => {
  await mockServices(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await expect(page.getByRole('article').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const boxes = await page.locator('button:visible, input:visible').evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect()).map(({ width, height }) => Math.min(width, height)),
  );
  expect(Math.min(...boxes)).toBeGreaterThanOrEqual(44);
});

test('publishes evidence, shows it once and updates another open page', async ({ page, browser }) => {
  const mocks = await mockServices(page);
  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  const otherMocks = await mockServices(otherPage);
  await Promise.all([page.goto('/'), otherPage.goto('/')]);
  await signIn(page);

  let openGate = () => {};
  mocks.storage.gate = new Promise((resolve) => (openGate = resolve));
  await submitEvidence(page, 'Seen near the library');

  // Optimistic state while the upload is still running
  await expect(page.getByRole('article', { name: 'Your post' })).toContainText('Not published yet');
  await expect(page.getByRole('progressbar', { name: 'Upload progress' })).toBeVisible();

  const created = page.waitForResponse((res) => res.url().endsWith('/posts') && res.request().method() === 'POST');
  openGate();
  const response = await created;
  expect(response.status()).toBe(201);
  const saved: unknown = await response.json();
  expect(saved).toMatchObject({ authorUid: 'e2e-user', username: 'tester', caption: 'Seen near the library' });

  await expect(page.getByText('Your evidence is published.')).toBeVisible();
  await expect(page.getByText('Not published yet')).toBeHidden();

  // Pusher delivers the event to the author and to the other visitor, twice
  const card = { name: 'tester' };
  const requestsBefore = otherMocks.apiRequests.length;
  for (const target of [mocks, otherMocks, otherMocks]) await target.publish(saved);
  await expect(otherPage.getByRole('article', card)).toHaveCount(1);
  await expect(page.getByRole('article', card)).toHaveCount(1);
  await expect(page.getByRole('article')).toHaveCount(2);
  expect(otherMocks.apiRequests).toHaveLength(requestsBefore);

  // The image went to storage as browser-encoded multipart; the API only received JSON
  expect(mocks.uploads).toHaveLength(1);
  expect(mocks.uploads[0]?.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/);
  const mutations = mocks.apiRequests.filter((request) => request.method() === 'POST');
  expect(mutations.map((request) => request.headers()['content-type'])).toEqual(['application/json', 'application/json']);

  await page.reload();
  await expect(page.getByRole('article', card)).toHaveCount(1);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

  expect(mocks.consoleProblems).toEqual([]);
  expect(otherMocks.consoleProblems).toEqual([]);
  await otherContext.close();
});

test('rolls back when storage rejects the image', async ({ page }) => {
  const mocks = await mockServices(page);
  mocks.storage.status = 400;
  await page.goto('/');
  await signIn(page);
  await submitEvidence(page, 'Never published');

  await expect(page.getByRole('alert')).toContainText('storage provider rejected the image');
  await expect(page.getByRole('article', { name: 'Your post' })).toBeHidden();
  await expect(page.getByLabel('Caption')).toHaveValue('Never published');
  expect(mocks.apiRequests.filter((r) => r.method() === 'POST' && r.url().endsWith('/posts'))).toEqual([]);
});

test('rolls back when the post cannot be saved', async ({ page }) => {
  await mockServices(page);
  await page.route('**/api/v2/posts', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 500, headers: { 'Access-Control-Allow-Origin': '*' }, json: { error: 'Internal server error' } })
      : route.fallback(),
  );
  await page.goto('/');
  await signIn(page);
  await submitEvidence(page, 'Upload worked, save failed');

  await expect(page.getByRole('alert')).toContainText('Internal server error (HTTP 500)');
  await expect(page.getByRole('article', { name: 'Your post' })).toBeHidden();
});

test('rejects a wrong password and an unsupported file', async ({ page }) => {
  const mocks = await mockServices(page);
  await page.goto('/');
  await page.getByLabel('Email').fill('tester@example.com');
  await page.getByLabel('Password').fill('wrong');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('The email or password is incorrect.');

  await signIn(page);
  await page.getByLabel('Image').setInputFiles({ ...pngFile, name: 'a.gif', mimeType: 'image/gif' });
  await page.getByLabel('Caption').fill('x');
  await page.getByRole('button', { name: 'Publish evidence' }).click();
  await expect(page.getByText('Choose a JPEG, PNG or WebP image.')).toBeVisible();
  expect(mocks.apiRequests.filter((request) => request.method() === 'POST')).toEqual([]);
});

test('the running API refuses unauthenticated and forged mutations', async ({ request }) => {
  for (const path of ['media/sign', 'posts']) {
    const url = `http://127.0.0.1:4190/api/v2/${path}`;
    expect((await request.post(url, { data: {} })).status()).toBe(401);
    expect((await request.post(url, { data: {}, headers: { Authorization: 'Bearer a.e30.forged' } })).status()).toBe(401);
  }
});
