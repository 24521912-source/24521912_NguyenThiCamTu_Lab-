import type { Page } from '@playwright/test';

import { expect, openLive, signIn, test } from './fixtures.ts';

/** Finds and runs a tool through the browser's own WebMCP registry, as an agent does. */
const run = (page: Page, name: string, input: object = {}) =>
  page.evaluate(
    async ([toolName, toolInput]) => {
      interface Registry {
        getTools: () => Promise<{ name: string }[]>;
        executeTool: (tool: object, input: object) => Promise<string>;
      }
      const { modelContext } = document as unknown as { modelContext: Registry };
      const tool = (await modelContext.getTools()).find((candidate) => candidate.name === toolName);
      return JSON.parse(await modelContext.executeTool(tool!, toolInput)) as Record<string, unknown>;
    },
    [name, input] as const,
  );

test('changes data only after the user approves on the page', async ({ page, services }) => {
  await openLive(page, '/matchday');
  test.skip(!(await page.evaluate(() => 'modelContext' in document)), 'This browser build has no WebMCP.');

  expect(await run(page, 'get_team_status')).toMatchObject({ team: 'Man Dan FC', isDemo: true });
  expect(await run(page, 'sign_petition')).toMatchObject({ status: 'signed-out' });

  await signIn(page, 'agent-user');
  const input = { matchId: 'round-12', text: 'Sent by a browser tool' };
  const mutations = () => services.apiRequests.filter((request) => request.method() === 'POST');
  const dialog = page.getByRole('dialog', { name: 'Allow this action?' });

  const denied = run(page, 'add_reaction', input);
  await expect(dialog).toContainText('Sent by a browser tool');
  await dialog.getByRole('button', { name: 'Deny' }).click();
  expect(await denied).toMatchObject({ status: 'denied' });
  const closed = run(page, 'sign_petition');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await closed).toMatchObject({ status: 'denied' });
  expect(mutations()).toHaveLength(0);

  const approved = run(page, 'add_reaction', input);
  await dialog.getByRole('button', { name: 'Approve' }).click();
  expect(await approved).toMatchObject({ status: 'published' });
  expect(mutations()).toHaveLength(1);
  await expect(page.getByText('Sent by a browser tool')).toHaveCount(1);
});
