import { test as base, expect, type Page } from '@playwright/test';
import { syntheticEvents } from '../server/stream.ts';

// Fixed values for tests only. They work only on the server that Playwright starts.
const TOKENS = {
  alice: 'e2e-only-alice-0123456789-abcdefghijk',
  carol: 'e2e-only-carol-0123456789-abcdefghijk',
};
export const API_USERS = `alice:editor:${TOKENS.alice},carol:viewer:${TOKENS.carol}`;

/** Every test also fails on a CSP violation or an uncaught error in the page. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.exposeFunction('reportViolation', (violation: string) => problems.push(violation));
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) => {
        const report = (window as unknown as { reportViolation: (text: string) => void }).reportViolation;
        report(`CSP: ${event.violatedDirective} ${event.blockedURI}`);
      });
    });
    await use(page);
    expect(problems).toEqual([]);
  },
});

export { expect };

export async function signIn(page: Page, user: keyof typeof TOKENS = 'alice') {
  await page.goto('/');
  await page.getByLabel('Access token').fill(TOKENS[user]);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: `Signed in as ${user}` })).toBeFocused();
}

export async function setStream(page: Page, options: { tokens: number; rate: number; mode?: 'Batched' | 'Baseline' }) {
  await page.getByLabel(/^Tokens \(/).fill(String(options.tokens));
  await page.getByLabel(/^Tokens per second/).fill(String(options.rate));
  await page.getByLabel(options.mode ?? 'Batched').check();
}

export const streamStatus = (page: Page) => page.getByRole('region', { name: 'Stream a response' }).getByRole('status');

export const outputText = async (page: Page) =>
  (await page.getByRole('group', { name: 'Response' }).getByRole('paragraph').allTextContents()).join('\n\n');

/** The text that the server generates for the default seed. */
export const expectedText = (tokens: number) =>
  [...syntheticEvents({ tokens, rate: 200, seed: 1 })].map((event) => (event.type === 'token' ? event.text : '')).join('');
