import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ApprovalGate, type Decision } from '../../src/approval/gate.ts';
import { PatchRejected, PatchService, type PatchEdit } from '../../src/patch/patch.ts';

const HTML = '<p>user note</p>\n<button type="button" id="like-button" class="icon-button"><svg aria-hidden="true"></svg></button>\n';
const EDIT: PatchEdit = {
  path: 'index.html',
  find: '<button type="button" id="like-button" class="icon-button">',
  replace: '<button type="button" id="like-button" class="icon-button" aria-label="Like post">',
  reason: 'Icon-only button has no accessible name',
  expectedChecks: ['browser_snapshot shows button "Like post"'],
};

let root: string;
let outside: string;
let service: PatchService;
const file = () => join(root, 'index.html');
const gateWith = (...answers: Decision[]) => new ApprovalGate(async () => answers.shift() ?? 'cancelled');

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'ex22-root-'));
  outside = await mkdtemp(join(tmpdir(), 'ex22-outside-'));
  await writeFile(file(), HTML);
  await writeFile(join(outside, 'secret.html'), 'outside');
  service = new PatchService(root, ['index.html', 'linked/secret.html', 'app.js']);
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
  await rm(outside, { recursive: true, force: true });
});

describe('PatchService.propose', () => {
  it('builds a proposal with target, diff, reason, checks and hashes', async () => {
    const proposal = await service.propose(EDIT);
    expect(proposal.diff).toContain('-<button type="button" id="like-button" class="icon-button"><svg');
    expect(proposal.diff).toContain('+<button type="button" id="like-button" class="icon-button" aria-label="Like post"><svg');
    expect(proposal.baseSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(proposal.patchSha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it.each(['../package.json', '..\\package.json', 'C:/Windows/win.ini', '/etc/passwd', 'styles.css', 'index.html\0'])('rejects path %s', async (path) => {
    await expect(service.propose({ ...EDIT, path })).rejects.toThrow(PatchRejected);
  });

  it('rejects a directory junction/symlink that resolves outside the root', async () => {
    await symlink(outside, join(root, 'linked'), 'junction');
    await expect(service.propose({ ...EDIT, path: 'linked/secret.html', find: 'outside' })).rejects.toThrow(/escapes/);
  });

  it('rejects ambiguous or missing replacement anchors and malformed input', async () => {
    await writeFile(join(root, 'app.js'), 'a a');
    await expect(service.propose({ ...EDIT, path: 'app.js', find: 'a' })).rejects.toThrow(/exactly once/);
    await expect(service.propose({ ...EDIT, find: 'not present' })).rejects.toThrow(/exactly once/);
    await expect(service.propose({ ...EDIT, extra: true })).rejects.toThrow(/Invalid patch proposal/);
    await expect(service.propose({ ...EDIT, expectedChecks: [] })).rejects.toThrow(/Invalid patch proposal/);
  });
});

describe('approval-gated apply', () => {
  it('writes only after explicit human approval and preserves unrelated content', async () => {
    const gate = gateWith('approved');
    const proposal = await service.propose(EDIT);
    const grant = await gate.request(proposal);
    await service.apply(proposal, (p) => gate.consume(grant, p));
    const after = await readFile(file(), 'utf8');
    expect(after).toContain('aria-label="Like post"');
    expect(after.startsWith('<p>user note</p>\n')).toBe(true);
  });

  it.each(['denied', 'cancelled'] as const)('%s approval leaves the file unchanged', async (decision) => {
    const gate = gateWith(decision);
    const proposal = await service.propose(EDIT);
    const grant = await gate.request(proposal);
    expect(grant).toBeNull();
    await expect(service.apply(proposal, (p) => gate.consume(grant, p))).rejects.toThrow(/No valid human approval/);
    expect(await readFile(file(), 'utf8')).toBe(HTML);
  });

  it('treats a throwing prompt and an aborted request as cancelled', async () => {
    const proposal = await service.propose(EDIT);
    expect(await new ApprovalGate(async () => Promise.reject(new Error('tty closed'))).request(proposal)).toBeNull();
    const controller = new AbortController();
    controller.abort();
    expect(await gateWith('approved').request(proposal, controller.signal)).toBeNull();
  });

  it('rejects a fabricated approval (model text or a look-alike object)', async () => {
    const gate = gateWith();
    const proposal = await service.propose(EDIT);
    for (const fake of ['approved', { binding: `${proposal.id}:${proposal.patchSha256}:${proposal.baseSha256}` }, { approved: true }]) {
      await expect(service.apply(proposal, (p) => gate.consume(fake, p))).rejects.toThrow(/No valid human approval/);
    }
    expect(await readFile(file(), 'utf8')).toBe(HTML);
  });

  it('rejects a stale patch when the user edited the file after approval', async () => {
    const gate = gateWith('approved');
    const proposal = await service.propose(EDIT);
    const grant = await gate.request(proposal);
    await writeFile(file(), `${HTML}<p>new user change</p>\n`);
    await expect(service.apply(proposal, (p) => gate.consume(grant, p))).rejects.toThrow(/stale/);
    expect(await readFile(file(), 'utf8')).toContain('new user change');
    expect(await readFile(file(), 'utf8')).not.toContain('aria-label');
  });

  it('binds approval to the exact patch: a modified or different proposal is rejected', async () => {
    const gate = gateWith('approved', 'approved');
    const proposal = await service.propose(EDIT);
    const tampered = { ...proposal, replace: '<button onclick="steal()">' };
    const grant = await gate.request(proposal);
    await expect(service.apply(tampered, (p) => gate.consume(grant, p))).rejects.toThrow(/modified/);
    const other = await service.propose({ ...EDIT, replace: `${EDIT.find.slice(0, -1)} title="x">` });
    const grant2 = await gate.request(proposal);
    await expect(service.apply(other, (p) => gate.consume(grant2, p))).rejects.toThrow(/No valid human approval/);
    expect(await readFile(file(), 'utf8')).toBe(HTML);
  });

  it('requires fresh approval for every write (grants are single-use)', async () => {
    const gate = gateWith('approved');
    const proposal = await service.propose(EDIT);
    const grant = await gate.request(proposal);
    await service.apply(proposal, (p) => gate.consume(grant, p));
    await writeFile(file(), HTML);
    const again = await service.propose(EDIT);
    await expect(service.apply(again, (p) => gate.consume(grant, p))).rejects.toThrow(/No valid human approval/);
    expect(await readFile(file(), 'utf8')).toBe(HTML);
  });
});
