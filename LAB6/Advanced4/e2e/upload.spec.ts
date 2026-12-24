import sharp from 'sharp';
import { expect, signIn, test } from './fixtures.ts';

const image = () => sharp({ create: { width: 80, height: 60, channels: 3, background: '#cc8844' } }).png().toBuffer();

test('upload and publish work with the keyboard only', async ({ page }) => {
  await signIn(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Image file')).toBeFocused();
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await (await chooser).setFiles({ name: 'sample.png', mimeType: 'image/png', buffer: await image() });

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Upload' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('sample.png was accepted. Only you can see it.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload' })).toBeFocused();
  await expect(page.getByRole('img', { name: 'Preview of sample.png' })).toHaveJSProperty('naturalWidth', 80);

  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(page.getByText('sample.png is published to all signed-in users.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Published' })).toBeFocused();
});

test('a spoofed file is refused with an error linked to the field', async ({ page }) => {
  await signIn(page);
  const input = page.getByLabel('Image file');
  await input.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('This is a text file.') });
  await page.getByRole('button', { name: 'Upload' }).click();
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveAccessibleDescription(/Only JPEG and PNG images are accepted/);
  await expect(page.getByRole('img')).toHaveCount(0);
});

test('a viewer has no upload form', async ({ page }) => {
  await signIn(page, 'carol');
  await expect(page.getByText('cannot upload')).toBeVisible();
  await expect(page.getByLabel('Image file')).toHaveCount(0);
});

test('a wrong token gives a linked error and returns the focus', async ({ page }) => {
  await page.goto('/');
  const token = page.getByLabel('Access token');
  await token.fill('wrong');
  await page.keyboard.press('Enter');
  await expect(token).toHaveAccessibleDescription(/Sign in with a valid access token/);
  await expect(token).toBeFocused();
});
