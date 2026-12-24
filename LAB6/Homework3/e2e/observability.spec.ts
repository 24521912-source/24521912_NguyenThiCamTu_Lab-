import { expect, test } from './fixtures.ts';

const count = (payloads: string[], text: string) => payloads.join('\n').split(text).length - 1;

test('sends each Core Web Vital once and leaves out the URL query', async ({ page, telemetry }) => {
  await page.goto('/?token=private-value');
  // Browsers do not report interactions faster than about 40 ms, so this click is made slow enough to measure.
  await page.evaluate(() => {
    document.addEventListener('click', () => {
      const end = performance.now() + 120;
      while (performance.now() < end);
    });
  });
  await page.getByRole('button', { name: 'Play next update' }).click();
  await expect(page.getByTestId('streak-count')).toHaveText('5');

  // The SDK reports INP and CLS when the page is hidden, which a headless tab never is.
  // It handles the interaction in the background first. Hiding after 0.5 s lost INP, so this waits longer.
  await page.waitForTimeout(2_500);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });

  for (const name of ['lcp', 'inp', 'cls']) {
    await expect
      .poll(() => count(telemetry, `"browser.web_vital.${name}.value"`), { message: name, timeout: 15_000 })
      .toBe(1);
  }
  expect(telemetry.join('\n')).not.toContain('private-value');
});

test('shows a fallback and reports the error when rendering fails', async ({ page, telemetry, browserErrors }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Intl.DateTimeFormat.prototype, 'format', {
      get() {
        throw new Error('Forced render failure');
      },
    });
  });
  await page.goto('/');

  await expect(page.getByRole('alert')).toContainText('The dashboard stopped working');
  await expect(page.getByRole('button', { name: 'Reload the page' })).toBeVisible();
  await expect.poll(() => count(telemetry, '"value":"Forced render failure"')).toBeGreaterThan(0);

  // React logs the forced error. Anything else is still a failure.
  expect(browserErrors.every((message) => message.includes('Forced render failure'))).toBe(true);
  browserErrors.length = 0;
});
