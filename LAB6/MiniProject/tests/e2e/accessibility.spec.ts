import AxeBuilder from '@axe-core/playwright';

import { expect, openLive, signIn, test } from './fixtures.ts';

const ROUTES = ['/', '/reels', '/matchday', '/dossier/library-staircase', '/missing-page'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

for (const path of ROUTES) {
  test(`${path} has no axe violations in both themes and fits a phone`, async ({ page }) => {
    await openLive(page, path);
    await signIn(page, 'alice');
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await page.getByRole('button', { name: 'Dark theme' }).click();
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
    }

    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const small = await page.locator('button:visible, input:visible, select:visible, textarea:visible, summary:visible, nav a:visible').evaluateAll((elements) =>
      elements.filter((element) => Math.min(element.getBoundingClientRect().width, element.getBoundingClientRect().height) < 44).map((element) => element.outerHTML),
    );
    expect(small).toEqual([]);
  });

  test(`${path} lets the keyboard reach the end of the page and return`, async ({ page }) => {
    await openLive(page, path);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    // Marks each stop. A trap never reaches the body again.
    const stops = new Set<string>();
    for (let index = 0; index < 150; index += 1) {
      const stop = await page.evaluate(() => {
        const element = document.activeElement;
        if (!element || element === document.body) return null;
        element.setAttribute('data-stop', element.getAttribute('data-stop') ?? String(document.querySelectorAll('[data-stop]').length));
        return element.getAttribute('data-stop');
      });
      if (stop === null) break;
      stops.add(stop);
      await page.keyboard.press('Tab');
    }
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    expect(stops.size).toBeGreaterThan(5);
  });
}

test('moves focus to the content after navigation and keeps it inside the menu', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openLive(page, '/');
  const menu = page.getByRole('button', { name: 'Menu' });
  await menu.click();
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  for (let index = 0; index < 8; index += 1) {
    await page.keyboard.press('Tab');
    // The browser's own controls may take a turn, but nothing behind the dialog may.
    expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest('dialog')))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await dialog.getByRole('link', { name: 'Man Dan FC' }).click();
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page).toHaveTitle('Man Dan FC | S3T Pulse');
});
