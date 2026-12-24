import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test as base } from '@playwright/test';
import { preparePatch } from '../../packages/mcp-audit-server/src/a11y/patchPreview.ts';
import type { PatchCandidate } from '../../packages/mcp-audit-server/src/a11y/patchTypes.ts';
import { runQaAgent } from '../../packages/audit-agent/src/agent/runAgent.ts';
import { createScriptedModel } from '../../packages/audit-agent/src/agent/scriptedModel.ts';
import { startDemoSite, type DemoSite } from '../../packages/audit-agent/src/host/demo.ts';
import { connectServer } from '../../packages/mcp-audit-server/src/mcp/client.ts';
import { createGrantKey, GRANT_META_KEY, issueGrant } from '../../packages/mcp-audit-server/src/security/approvalGrant.ts';

const FIXTURE = path.join(import.meta.dirname, '../../packages/mcp-audit-server/tests/fixtures/web/faulty.html');

// The site is a disposable copy. The model is scripted and the test plays the human reviewer; everything else is real.
const test = base.extend<{ site: DemoSite; source: () => Promise<string> }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires a destructured first argument
  site: async ({}, use) => {
    const site = await startDemoSite();
    await use(site);
    await site.close();
  },
  source: async ({ site }, use) => {
    await use(() => readFile(path.join(site.root, site.source), 'utf8'));
  },
});

test('detects, previews, applies approved patches and re-audits the live page', async ({ page, site, source }) => {
  await page.goto(site.url);
  await expect(page.getByRole('button', { name: 'Save task' })).toHaveCount(0);
  await expect(page.getByRole('button')).toHaveAccessibleName('');

  const reviewed: PatchCandidate[] = [];
  const result = await runQaAgent({
    ...site,
    model: createScriptedModel(site),
    ask: async (patch) => {
      reviewed.push(patch);
      expect(await source()).not.toContain(patch.diff.match(/^\+ *(<.*>)/m)![1]);
      return true;
    },
  });

  expect(result).toMatchObject({ outcome: 'applied-remaining-defects', stopReason: 'completed', stepsUsed: 9 });
  expect(result.patches.map((patch) => patch.diff)).toEqual(reviewed.map((patch) => patch.diff));
  expect(result.patches.map((patch) => patch.verification)).toEqual([3, 2, 1].map((remainingViolations) => ({ status: 'fixed', remainingViolations })));

  // Independent check in a separate browser, not through the audit tool.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Save task' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Priority' })).toBeVisible();
  await expect(page.locator('#task-title')).toHaveAttribute('aria-label', 'Task title');
  const restored = (await source()).replaceAll(/ aria-label="[^"]*"/g, '');
  expect(restored).toBe(await readFile(FIXTURE, 'utf8'));
});

test('a denied patch changes nothing, and a later approval in the same run still works', async ({ page, site, source }) => {
  const original = await source();
  const seen: string[] = [];
  const result = await runQaAgent({
    ...site,
    model: createScriptedModel(site),
    ask: async () => {
      seen.push(await source());
      return seen.length === 2;
    },
  });
  expect(result.patches.map((patch) => [patch.decision, patch.applied])).toEqual([
    ['denied', false],
    ['approved', true],
    ['denied', false],
  ]);
  expect(seen[1]).toBe(original);
  expect(await source()).toBe(original.replace('<select ', '<select aria-label="Priority" '));
  await page.goto(site.url);
  await expect(page.getByRole('combobox', { name: 'Priority' })).toBeVisible();
  await expect(page.getByRole('button')).toHaveAccessibleName('');
});

test('a direct MCP client cannot bypass the review', async ({ site, source }) => {
  const original = await source();
  const request = { path: site.source, rule: 'button-name' as const, elementId: 'save-task', accessibleName: 'Save task' };
  // One server has no approval host at all; the other has a host whose key the caller does not know.
  for (const options of [{}, { grantKey: createGrantKey() }]) {
    const client = await connectServer({ root: site.root, allowedOrigins: [new URL(site.url).origin], ...options });
    try {
      const forged = issueGrant(createGrantKey(), await preparePatch(site.root, request));
      for (const _meta of [{}, { [GRANT_META_KEY]: 'approved' }, { [GRANT_META_KEY]: forged }]) {
        const result = await client.callTool({ name: 'propose_a11y_patch', arguments: request, _meta });
        expect(result.isError).toBe(true);
      }
    } finally {
      await client.close();
    }
  }
  expect(await source()).toBe(original);
});
