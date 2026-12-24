import { test as base, expect } from '@playwright/test';

interface Fixtures {
  /** Raw monitoring payloads. No test reaches a real Sentry project. */
  telemetry: string[];
  /** Console and page errors. Every test must end with none, unless it clears the list. */
  browserErrors: string[];
}

export const test = base.extend<Fixtures>({
  telemetry: [
    async ({ context }, use) => {
      const payloads: string[] = [];
      await context.route('http://sentry.invalid/**', async (route) => {
        payloads.push(route.request().postDataBuffer()?.toString('utf8') ?? '');
        await route.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } });
      });
      await use(payloads);
    },
    { auto: true },
  ],
  browserErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await use(errors);
      expect(errors, 'unexpected browser errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
