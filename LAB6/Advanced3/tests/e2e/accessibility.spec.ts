import { expect, test } from '@playwright/test';
import { collectAccessibility } from '../../src/evidence/accessibility.ts';
import { LIMITS } from '../../src/security/limits.ts';
import { servePages } from './pages.ts';

const html = (body: string) => `<!doctype html><html lang="en"><head><title>Test</title></head><body><main>${body}</main></body></html>`;

test('the preview page has no violations and an ARIA tree', async () => {
  const report = await collectAccessibility();
  expect(report.findings).toEqual([]);
  expect(report.ariaSnapshot).toContain('- heading "Task board" [level=1]');
  expect(report.ariaSnapshot).toContain('button "Add task"');
});

test('detects seeded defects', async () => {
  const site = await servePages({ '/': html('<h1>Faulty</h1><button id="save"></button><input id="email">') });
  const report = await collectAccessibility({ origin: site.origin });
  site.close();
  expect(report.findings.map(({ rule, target }) => [rule, target])).toEqual([
    ['button-name', '#save'],
    ['label', '#email'],
    // An empty button is also smaller than the 24 px minimum of WCAG 2.2.
    ['target-size', '#save'],
  ]);
  expect(report.findings[0]).toMatchObject({ id: 'a11y-1', impact: 'critical' });
});

test('blocks requests to other origins, including other loopback ports', async () => {
  const other = await servePages({ '/': 'secret' });
  const { host } = new URL(other.origin);
  const site = await servePages({
    '/': html(`<h1>Leaky</h1><img alt="" src="${other.origin}/pixel"><script>
      fetch('${other.origin}/fetch').catch(() => {});
      fetch('https://example.com/').catch(() => {});
      new WebSocket('ws://${host}/socket');
    </script>`),
  });
  const report = await collectAccessibility({ origin: site.origin });
  site.close();
  other.close();
  expect(other.requests).toEqual([]);
  expect(report.blockedRequests).toBeGreaterThanOrEqual(4);
});

test('refuses a redirect to another origin and a route outside the preview', async () => {
  const other = await servePages({ '/': html('<h1>Elsewhere</h1>') });
  const site = await servePages({ '/': { redirect: `${other.origin}/` } });
  await expect(collectAccessibility({ origin: site.origin })).rejects.toThrow('left its origin');
  await expect(collectAccessibility({ origin: site.origin, route: `${other.origin}/` })).rejects.toThrow('leaves the preview origin');
  site.close();
  other.close();
  expect(other.requests).toEqual([]);
});

test('bounds and redacts page-controlled text', async () => {
  const token = `ghp_${'a1'.repeat(18)}`;
  const buttons = '<button></button>'.repeat(LIMITS.accessibilityFindings + 5);
  const site = await servePages({ '/': html(`<h1>${token}</h1>${buttons}<p>${'long '.repeat(2_000)}</p>`) });
  const report = await collectAccessibility({ origin: site.origin });
  site.close();
  expect(report.findings).toHaveLength(LIMITS.accessibilityFindings);
  expect(report.truncated).toBe(true);
  expect(report.ariaSnapshot.length).toBeLessThanOrEqual(LIMITS.ariaSnapshot);
  expect(JSON.stringify(report)).not.toContain(token);
});

test('stops a page that never becomes idle', async () => {
  const site = await servePages({ '/': html('<h1>Busy</h1><script>for (;;) {}</script>') });
  const started = Date.now();
  await expect(collectAccessibility({ origin: site.origin, timeoutMs: 3_000 })).rejects.toThrow('timed out');
  site.close();
  expect(Date.now() - started).toBeLessThan(20_000);
});
