import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { PUBLIC_URL, UPLOAD_URL, USER, mockBackend, pngFile } from './mockBackend';

const consoleErrors: string[] = [];
const allowedErrors: RegExp[] = [];

/** Chrome logs every non-2xx response; tests that provoke one whitelist exactly that status. */
function allowFailedResource(status: number) {
  allowedErrors.push(new RegExp(`Failed to load resource: .*\\b${status}\\b`));
}

test.beforeEach(({ page }) => {
  consoleErrors.length = 0;
  allowedErrors.length = 0;
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
});

test.afterEach(() => {
  expect(consoleErrors.filter((text) => !allowedErrors.some((pattern) => pattern.test(text)))).toEqual([]);
});

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email').fill(USER.email);
  await page.getByLabel('Password').fill(USER.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('form', { name: 'Upload an image' })).toBeVisible();
}

test.describe('presigned upload workflow (mocked Firebase, API and storage)', () => {
  test('signed-out visitors only see the sign-in form', async ({ page }) => {
    await mockBackend(page);
    await page.goto('/');

    await expect(page.getByRole('form', { name: 'Sign in to upload' })).toBeVisible();
    await expect(page.getByLabel('Image', { exact: true })).toHaveCount(0);
  });

  test('uploads the raw file directly to storage, then saves metadata only', async ({ page }) => {
    const traffic = await mockBackend(page);
    const apiRequests: { contentType: string | undefined; bytes: number }[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/')) {
        apiRequests.push({ contentType: request.headers()['content-type'], bytes: request.postDataBuffer()?.length ?? 0 });
      }
    });
    await signIn(page);

    await page.getByLabel('Image', { exact: true }).setInputFiles(pngFile(2048));
    await page.getByLabel('Caption').fill('Evidence from the match');
    await page.getByRole('button', { name: 'Upload' }).click();

    await expect(page.getByRole('status')).toContainText('Post published.');
    await expect(page.getByRole('link', { name: 'View image' })).toHaveAttribute('href', PUBLIC_URL);

    const [sign] = traffic.sign;
    expect(sign?.headers()['authorization']).toMatch(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
    expect(sign?.postDataJSON()).toEqual({ mimeType: 'image/png', size: 2048 });

    const put = traffic.put.find((request) => request.method() === 'PUT');
    expect(put?.url()).toBe(UPLOAD_URL);
    expect(put?.headers()['content-type']).toBe('image/png');
    expect(put?.headers()['authorization']).toBeUndefined();
    expect(put?.postDataBuffer()?.length).toBe(2048);

    expect(traffic.posts).toHaveLength(1);
    expect(traffic.posts[0]?.postDataJSON()).toEqual({ caption: 'Evidence from the match', mediaUrl: PUBLIC_URL });

    // Post media never reaches Express (or the Multer avatar route): API calls carry small JSON only.
    expect(apiRequests).toHaveLength(2);
    for (const request of apiRequests) {
      expect(request.contentType).toBe('application/json');
      expect(request.bytes).toBeLessThan(512);
    }
  });

  test('a rejected storage upload never creates a post', async ({ page }) => {
    allowFailedResource(403);
    const traffic = await mockBackend(page, { storageStatus: 403 });
    await signIn(page);

    await page.getByLabel('Image', { exact: true }).setInputFiles(pngFile());
    await page.getByLabel('Caption').fill('Should not be saved');
    await page.getByRole('button', { name: 'Upload' }).click();

    await expect(page.getByRole('alert')).toContainText('Storage rejected the upload (HTTP 403).');
    await expect(page.getByRole('button', { name: 'Upload' })).toBeEnabled();
    expect(traffic.posts).toHaveLength(0);
  });

  test('invalid files are rejected before any signing request', async ({ page }) => {
    const traffic = await mockBackend(page);
    await signIn(page);

    await page.getByLabel('Image', { exact: true }).setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
    await expect(page.getByRole('alert')).toContainText('Only JPEG, PNG or WebP images are allowed.');

    await page.getByLabel('Image', { exact: true }).setInputFiles(pngFile(5 * 1024 * 1024 + 1));
    await expect(page.getByRole('alert')).toContainText('5 MiB limit');

    await page.getByLabel('Caption').fill('caption');
    await page.getByRole('button', { name: 'Upload' }).click();
    expect(traffic.sign).toHaveLength(0);
  });

  test('rapid repeated submits send a single upload', async ({ page }) => {
    const traffic = await mockBackend(page);
    await signIn(page);

    await page.getByLabel('Image', { exact: true }).setInputFiles(pngFile());
    await page.getByLabel('Caption').fill('Once only');
    await page.getByRole('form', { name: 'Upload an image' }).evaluate((form: HTMLFormElement) => {
      form.requestSubmit();
      form.requestSubmit();
    });

    await expect(page.getByRole('status')).toContainText('Post published.');
    expect(traffic.sign).toHaveLength(1);
    expect(traffic.posts).toHaveLength(1);
  });

  test('the whole flow works from the keyboard', async ({ page }) => {
    const traffic = await mockBackend(page);
    await page.goto('/');
    await expect(page.getByRole('form', { name: 'Sign in to upload' })).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Email')).toBeFocused();
    await page.keyboard.type(USER.email);
    await page.keyboard.press('Tab');
    await page.keyboard.type(USER.password);
    await page.keyboard.press('Enter');

    await expect(page.getByRole('form', { name: 'Upload an image' })).toBeVisible();
    await page.getByLabel('Image', { exact: true }).setInputFiles(pngFile());
    await page.getByLabel('Image', { exact: true }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Caption')).toBeFocused();
    await page.keyboard.type('Keyboard upload');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Upload' })).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('status')).toContainText('Post published.');
    expect(traffic.posts).toHaveLength(1);
  });

  test('wrong credentials show an error and keep the upload form hidden', async ({ page }) => {
    allowFailedResource(400);
    await mockBackend(page);
    await page.goto('/');

    await page.getByLabel('Email').fill(USER.email);
    await page.getByLabel('Password').fill('wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('alert')).toContainText('Sign-in failed');
    await expect(page.getByLabel('Image', { exact: true })).toHaveCount(0);
  });
});
