import { expect, openLive, signIn, test } from './fixtures.ts';

const count = (payloads: string[], text: string) => payloads.join('\n').split(text).length - 1;

test('sends each Core Web Vital once and no private data', async ({ page, services }) => {
  const traced: string[] = [];
  page.on('request', (request) => {
    if (request.headers()['sentry-trace'] || request.headers().baggage) traced.push(request.url());
  });
  await openLive(page, '/matchday?private=query-value');
  await signIn(page, 'private-person');
  await page.getByLabel('Your reaction').fill('private draft');
  // Browsers do not report interactions faster than about 40 ms, so this click is made slow enough to measure.
  await page.evaluate(() => {
    document.addEventListener('click', () => {
      const end = performance.now() + 120;
      while (performance.now() < end);
    });
  });
  await page.getByRole('button', { name: 'Dark theme' }).click();

  // The SDK reports INP and CLS when the page is hidden, which a headless tab never is. It handles
  // the interaction in the background first, so this waits before it hides the page.
  await page.waitForTimeout(2_500);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
  for (const name of ['lcp', 'inp', 'cls']) {
    await expect.poll(() => count(services.telemetry, `"browser.web_vital.${name}.value"`), { message: name, timeout: 15_000 }).toBe(1);
  }
  for (const text of ['private-person', 'query-value', 'private draft', 'e2e-signature', 'identitytoolkit']) {
    expect(count(services.telemetry, text), text).toBe(0);
  }
  expect(traced).toEqual([]);
});

test('shows a fallback and reports the error when rendering fails', async ({ page, services }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Intl.NumberFormat.prototype, 'format', {
      get() {
        throw new Error('Forced render failure');
      },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('This page stopped working');
  await expect(page.getByRole('button', { name: 'Reload the page' })).toBeVisible();
  await expect.poll(() => count(services.telemetry, '"value":"Forced render failure"')).toBeGreaterThan(0);
  // React logs the forced error, and pusher-js may still write to the socket that the crash closed
  // during its handshake. Anything else is a failure.
  const expected = ['Forced render failure', 'WebSocket is already in CLOSING or CLOSED state.'];
  expect(services.problems.splice(0).filter((problem) => !expected.some((text) => problem.includes(text)))).toEqual([]);
});
