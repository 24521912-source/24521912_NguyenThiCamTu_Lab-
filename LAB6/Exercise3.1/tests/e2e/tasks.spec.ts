import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('adds, completes and removes a task with accessible controls', async ({ page }) => {
  const input = page.getByLabel('New task');
  const status = page.getByRole('status');

  await expect(page.getByRole('heading', { name: 'Task Tracker' })).toBeVisible();
  await expect(status).toHaveText('0 tasks remaining');

  await input.fill('Read chapter 3');
  await page.getByRole('button', { name: 'Add task' }).click();
  await input.fill('Write lab report');
  await input.press('Enter');

  await expect(input).toHaveValue('');
  await expect(status).toHaveText('2 tasks remaining');

  const first = page.getByRole('checkbox', { name: 'Read chapter 3' });
  await first.check();
  await expect(first).toBeChecked();
  await expect(status).toHaveText('1 task remaining');

  await page.getByRole('button', { name: 'Remove Write lab report' }).click();
  await expect(page.getByRole('checkbox', { name: 'Write lab report' })).toHaveCount(0);
  await expect(status).toHaveText('0 tasks remaining');
});

test('shows validation errors for empty and duplicate titles', async ({ page }) => {
  const input = page.getByLabel('New task');
  const add = page.getByRole('button', { name: 'Add task' });

  await add.click();
  await expect(page.getByRole('alert')).toHaveText('Task title is required.');
  await expect(input).toHaveAttribute('aria-invalid', 'true');

  await input.fill('Read chapter 3');
  await add.click();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await input.fill('  READ chapter   3 ');
  await add.click();
  await expect(page.getByRole('alert')).toHaveText('This task already exists.');
  await expect(page.getByRole('checkbox')).toHaveCount(1);
});
