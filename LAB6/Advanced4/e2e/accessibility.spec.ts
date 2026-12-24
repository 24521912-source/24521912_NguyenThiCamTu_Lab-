import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, setStream, signIn, streamStatus, test } from './fixtures.ts';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoViolations(page: Page, state: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), state).toEqual([]);
}

/** Shows an upload error, a stream error and a disabled button at the same time. */
async function showErrors(page: Page) {
  await page.getByLabel('Image file').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('text') });
  await page.getByRole('button', { name: 'Upload' }).click();
  await expect(page.getByText('Only JPEG and PNG images are accepted')).toBeVisible();
  await setStream(page, { tokens: 120, rate: 1000 });
  await page.getByLabel('Fail halfway').check();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(streamStatus(page)).toHaveText('Failed after 60 tokens');
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`axe finds no WCAG A or AA violation in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await expectNoViolations(page, 'sign-in');
    await signIn(page);
    await expectNoViolations(page, 'signed in');
    await showErrors(page);
    await expectNoViolations(page, 'errors');
  });
}

test('the whole page works at a width of 320 CSS pixels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signIn(page);
  await showErrors(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

for (const width of [320, 1000]) {
  test(`every target is at least 44x44 CSS pixels at a width of ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const targets = page.locator('button, input:not([type=radio], [type=checkbox]), textarea, .choice');
    const measure = async () => {
      const boxes = await Promise.all((await targets.all()).map((target) => target.boundingBox()));
      for (const box of boxes) {
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }
      return boxes.length;
    };
    expect(await measure()).toBe(2);
    await signIn(page);
    expect(await measure()).toBe(11);
  });
}

test('Tab reaches every control with a visible focus ring and leaves the page', async ({ page }) => {
  await signIn(page);
  const visited: string[] = [];
  for (let step = 0; step < 20; step += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const { outlineStyle, outlineWidth } = getComputedStyle(element);
      return { name: element.id || element.textContent || (element as HTMLInputElement).name, ring: `${outlineStyle} ${outlineWidth}` };
    });
    if (!focused) break;
    expect(focused.ring, focused.name).toBe('solid 3px');
    visited.push(focused.name);
  }
  expect(visited).toEqual(['Sign out', 'file', 'Upload', 'mode', 'tokens', 'rate', 'fail', 'Start', 'Stop', 'draft']);
});

test('screen readers get the state of the stream, not every token', async ({ page }) => {
  await signIn(page);
  await setStream(page, { tokens: 200, rate: 500 });
  const status = await streamStatus(page).elementHandle();
  const announced = await page.evaluateHandle((element) => {
    const texts: (string | null)[] = [];
    new MutationObserver(() => texts.push(element.textContent)).observe(element, { childList: true, characterData: true, subtree: true });
    return texts;
  }, status);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(streamStatus(page)).toHaveText('Complete: 200 tokens');
  expect(await announced.jsonValue()).toEqual(['Streaming…', 'Complete: 200 tokens']);
  await expect(page.locator('[aria-live] .output, [role=status] .output, [role=log] .output, .output[aria-live]')).toHaveCount(0);
});
