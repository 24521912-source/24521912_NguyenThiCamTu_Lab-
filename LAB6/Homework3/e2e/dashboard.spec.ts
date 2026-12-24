import { expect, test } from './fixtures.ts';

test('shows the streak, position, table, matches and stories from the sample season', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Man Dan FC Streak Tracker' })).toBeVisible();
  await expect(page.getByText('Demo mode. Local sample data, no live connection.')).toBeVisible();

  const streak = page.getByRole('region', { name: 'Current losing streak' });
  await expect(streak.getByTestId('streak-count')).toHaveText('4');
  await expect(streak).toContainText('Every completed match lost since 15 Nov 2026.');

  const position = page.getByRole('region', { name: 'League position' });
  await expect(position).toContainText('9th of 10');
  await expect(position).toContainText('Second from bottom');
  await expect(position).toContainText('Down 1 place, from 8th in the previous table.');

  const table = page.getByRole('table', { name: /League table/ });
  await expect(table.getByRole('row')).toHaveCount(11);
  await expect(table.getByRole('row', { name: /Man Dan FC/ })).toContainText('Tracked team');

  await expect(page.getByRole('region', { name: 'Recent matches' }).getByRole('listitem')).toHaveCount(6);
  await expect(page.getByRole('region', { name: 'Fan reactions' }).getByRole('listitem')).toHaveCount(3);
});

test('recalculates after a loss, a correction and a win, using only the keyboard', async ({ page }) => {
  await page.goto('/');
  const summary = page.getByTestId('summary');
  const stories = page.getByRole('region', { name: 'Fan reactions' }).getByRole('listitem');
  await expect(summary).toHaveText('Losing streak: 4. League position: 9th of 10.');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Play next update' })).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(summary).toHaveText('Losing streak: 5. League position: 10th of 10.');
  await expect(page.getByText('Bottom of the table')).toBeVisible();
  await expect(stories).toHaveCount(4);

  await page.keyboard.press('Enter');
  await expect(summary).toHaveText('Losing streak: 0. League position: 9th of 10.');
  await expect(page.getByText('No change from 9th in the previous table.')).toBeVisible();
  await expect(stories).toHaveCount(5);

  await page.keyboard.press('Space');
  await expect(summary).toHaveText('Losing streak: 0. League position: 7th of 10.');
  await expect(page.getByText('Up 2 places, from 9th in the previous table.')).toBeVisible();
  await expect(stories).toHaveCount(6);

  // The finished button keeps focus and does nothing more.
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Play next update' })).toBeFocused();
  await expect(stories).toHaveCount(6);
});

test('fits a 320 px screen and lets the keyboard scroll the table', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await expect(page.getByTestId('streak-count')).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  const scroller = page.locator('.table-scroll');
  await scroller.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => scroller.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
});

test.describe('data states', () => {
  test('loading does not look like an empty season', async ({ page }) => {
    await page.goto('/?scenario=loading');
    await expect(page.getByText('Loading match data…')).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
  });

  test('empty data has a message in each section', async ({ page }) => {
    await page.goto('/?scenario=empty');
    await expect(page.getByText('No completed matches yet, so there is no streak to count.')).toBeVisible();
    await expect(page.getByText('No league table has been published yet.')).toBeVisible();
    await expect(page.getByText('No fan reactions to a completed match yet.')).toBeVisible();
  });

  test('an error offers a retry that recovers', async ({ page }) => {
    await page.goto('/?scenario=error');
    await expect(page.getByText('Match data could not be loaded.')).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('streak-count')).toHaveText('4');
  });

  test('a lost connection keeps the last data visible', async ({ page }) => {
    await page.goto('/?scenario=disconnected');
    await expect(page.getByText('Connection lost. Showing the last data received while reconnecting.')).toBeVisible();
    await expect(page.getByTestId('streak-count')).toHaveText('4');
  });

  test('an invalid record is reported and ignored', async ({ page }) => {
    await page.goto('/?scenario=invalid');
    await expect(page.getByText('1 record was ignored because the data was not valid.')).toBeVisible();
    await expect(page.getByTestId('streak-count')).toHaveText('4');
  });
});
