import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyPatch } from '../../src/a11y/applyPatch.ts';
import { preparePatch } from '../../src/a11y/patchPreview.ts';
import type { PatchRequest } from '../../src/a11y/patchTypes.ts';
import { createGrantKey, GRANT_TTL_MS, issueGrant } from '../../src/security/approvalGrant.ts';
import { GrantStore } from '../../src/security/grantStore.ts';
import { proposeA11yPatch } from '../../src/tools/proposeA11yPatch.ts';
import { tempProject } from '../helpers.ts';

const SOURCE = '<h1>x</h1>\n<button id="save"></button>\n<button id="close"></button>\n';
const REQUEST: PatchRequest = { path: 'index.html', rule: 'button-name', elementId: 'save', accessibleName: 'Save' };

async function setup() {
  const root = await tempProject({ 'index.html': SOURCE, 'other.html': SOURCE });
  const key = createGrantKey();
  const grants = new GrantStore(key);
  return {
    root,
    key,
    grant: async (request = REQUEST, now?: number) => issueGrant(key, await preparePatch(root, request), now),
    call: (token: unknown, request = REQUEST) => proposeA11yPatch(root, grants, request, token),
    source: (file = 'index.html') => readFile(path.join(root, file), 'utf8'),
  };
}

describe('approval enforcement', () => {
  it('applies exactly the approved patch and leaves no temporary file', async () => {
    const t = await setup();
    const report = await t.call(await t.grant());
    expect(await t.source()).toBe(SOURCE.replace('<button id="save"', '<button aria-label="Save" id="save"'));
    expect(await t.source('other.html')).toBe(SOURCE);
    expect(report).toMatchObject({ applied: true, path: 'index.html', diff: expect.stringContaining('+<button aria-label="Save"') });
    expect((await readdir(t.root)).sort()).toEqual(['index.html', 'other.html']);
  });

  it.each([undefined, null, true, '', 'approved', 'a.b', { approved: true }])('refuses the fabricated approval %j', async (token) => {
    const t = await setup();
    await expect(t.call(token)).rejects.toThrow('Nothing was changed');
    expect(await t.source()).toBe(SOURCE);
  });

  it('refuses everything when no approval host started the server', async () => {
    const t = await setup();
    await expect(proposeA11yPatch(t.root, null, REQUEST, await t.grant())).rejects.toThrow('disabled');
    expect(await t.source()).toBe(SOURCE);
  });

  it('refuses a grant signed by another session or altered after signing', async () => {
    const t = await setup();
    const patch = await preparePatch(t.root, REQUEST);
    await expect(t.call(issueGrant(createGrantKey(), patch))).rejects.toThrow('not valid');
    const [body = '', signature] = (await t.grant()).split('.');
    const payload = { ...JSON.parse(Buffer.from(body, 'base64url').toString()), expiresAt: Date.now() + 1e9 };
    await expect(t.call(`${Buffer.from(JSON.stringify(payload)).toString('base64url')}.${signature}`)).rejects.toThrow('not valid');
    expect(await t.source()).toBe(SOURCE);
  });

  it('refuses an expired grant', async () => {
    const t = await setup();
    await expect(t.call(await t.grant(REQUEST, Date.now() - GRANT_TTL_MS - 1))).rejects.toThrow('expired');
    expect(await t.source()).toBe(SOURCE);
  });

  it.each<[string, Partial<PatchRequest>]>([
    ['name', { accessibleName: 'Delete' }],
    ['element', { elementId: 'close' }],
    ['file', { path: 'other.html' }],
  ])('refuses a grant issued for a different %s, and burns it', async (_label, change) => {
    const t = await setup();
    const token = await t.grant();
    await expect(t.call(token, { ...REQUEST, ...change })).rejects.toThrow('does not match');
    await expect(t.call(token)).rejects.toThrow('already used');
    expect([await t.source(), await t.source('other.html')]).toEqual([SOURCE, SOURCE]);
  });

  it('refuses a stale source, even when the change is unrelated to the fix', async () => {
    const t = await setup();
    // The edit is far from the fix, so the diff stays identical and only the source hash can reveal it.
    const padded = SOURCE + '\n'.repeat(10);
    const edited = `${padded}<!-- edited later -->\n`;
    await writeFile(path.join(t.root, 'index.html'), padded);
    const reviewed = await preparePatch(t.root, REQUEST);
    const token = await t.grant();
    await writeFile(path.join(t.root, 'index.html'), edited);
    expect((await preparePatch(t.root, REQUEST)).diff).toBe(reviewed.diff);
    await expect(t.call(token)).rejects.toThrow('source changed');
    expect(await t.source()).toBe(edited);
  });

  it('refuses a replay after success, also when the source is restored', async () => {
    const t = await setup();
    const token = await t.grant();
    await t.call(token);
    await writeFile(path.join(t.root, 'index.html'), SOURCE);
    await expect(t.call(token)).rejects.toThrow('already used');
    expect(await t.source()).toBe(SOURCE);
  });

  it('applies only one of two concurrent patches approved for the same revision', async () => {
    const t = await setup();
    const second = { ...REQUEST, elementId: 'close', accessibleName: 'Close' };
    const tokens = [await t.grant(), await t.grant(second)];
    const results = await Promise.allSettled([t.call(tokens[0]), t.call(tokens[1], second)]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
    expect(await t.source()).toBe(SOURCE.replace('<button id="save"', '<button aria-label="Save" id="save"'));
  });

  it('does not overwrite an edit made between the check and the write', async () => {
    const t = await setup();
    const patch = await preparePatch(t.root, REQUEST);
    await writeFile(path.join(t.root, 'index.html'), 'edited');
    await expect(applyPatch(t.root, patch)).rejects.toThrow('Nothing was changed');
    expect(await t.source()).toBe('edited');
    expect(await readdir(t.root)).toHaveLength(2);
  });
});
