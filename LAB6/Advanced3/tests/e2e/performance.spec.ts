import { expect, test } from '@playwright/test';
import { collectPerformance } from '../../src/evidence/performance.ts';
import { servePages } from './pages.ts';

const html = (body: string) => `<!doctype html><html lang="en"><title>Test</title><main>${body}</main></html>`;

test('measures the preview with a real trace', async () => {
  const report = await collectPerformance();
  expect(report.kind).toBe('synthetic-lab');
  expect(report.traceEvents).toBeGreaterThan(100);
  expect(report.lcpMs).toBeGreaterThan(0);
  expect(report.interactionMs).toBeGreaterThan(0);
});

test('shows a slow click handler and a late paint', async () => {
  const site = await servePages({
    '/': html(`<button onclick="const end = performance.now() + 300; while (performance.now() < end);">Save</button><script>
      setTimeout(() => document.querySelector('main').append(Object.assign(document.createElement('h1'), { textContent: 'Late heading '.repeat(20) })), 300);
    </script>`),
  });
  const report = await collectPerformance({ origin: site.origin });
  site.close();
  expect(report.interactionMs).toBeGreaterThanOrEqual(300);
  expect(report.longestTaskMs).toBeGreaterThanOrEqual(300);
  expect(report.lcpMs).toBeGreaterThanOrEqual(300);
});

test('reports no interaction for a page without a button', async () => {
  const site = await servePages({ '/': html('<h1>Text only</h1>') });
  const report = await collectPerformance({ origin: site.origin });
  site.close();
  expect(report.interactionMs).toBeNull();
  expect(report.lcpMs).toBeGreaterThan(0);
});
