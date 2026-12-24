import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { preparePatch, sha256, unifiedDiff } from '../../src/a11y/patchPreview.ts';
import type { PatchRequest } from '../../src/a11y/patchTypes.ts';
import { patchInputSchema } from '../../src/mcp/contracts.ts';
import { linkDir, tempProject, WEB_FIXTURES } from '../helpers.ts';

const FAULTY = await readFile(path.join(WEB_FIXTURES, 'faulty.html'), 'utf8');
const TSX = await readFile(path.join(import.meta.dirname, '../fixtures/patches/TaskForm.tsx'), 'utf8');
const request = (overrides: Partial<PatchRequest> = {}): PatchRequest =>
  patchInputSchema.parse({ path: 'index.html', rule: 'button-name', elementId: 'save-task', accessibleName: 'Save task', ...overrides });

describe('patch preview', () => {
  it.each([
    ['index.html', FAULTY],
    ['TaskForm.tsx', TSX],
    ['crlf.html', FAULTY.replaceAll(/\r?\n/g, '\r\n')],
    ['one-line.html', '<button id="save-task"></button>'],
  ])('creates a diff for %s that Git applies to exactly the expected result', async (file, source) => {
    const root = await tempProject({ [file]: source });
    const patch = await preparePatch(root, request({ path: file }));
    expect(patch.after.toString()).toBe(source.replace('<button id="save-task"', '<button aria-label="Save task" id="save-task"'));
    expect(patch.diff.split('\n').filter((line) => /^[-+](?![-+])/.test(line))).toHaveLength(2);
    expect(await readFile(path.join(root, file), 'utf8')).toBe(source);
    expect(patch.sourceSha256).toBe(sha256(source));

    execFileSync('git', ['-c', 'core.autocrlf=false', 'apply', '--whitespace=nowarn', '-'], { cwd: root, input: patch.diff });
    expect(await readFile(path.join(root, file))).toEqual(patch.after);
  });

  it('is deterministic and changes identity with the name or the source', async () => {
    const root = await tempProject({ 'index.html': FAULTY });
    const first = await preparePatch(root, request());
    expect(await preparePatch(root, request({ path: './index.html' }))).toEqual(first);
    expect((await preparePatch(root, request({ accessibleName: 'Store task' }))).id).not.toBe(first.id);
    await writeFile(path.join(root, 'index.html'), `${FAULTY}\n`);
    expect((await preparePatch(root, request())).sourceSha256).not.toBe(first.sourceSha256);
  });

  it('labels form controls', async () => {
    const root = await tempProject({ 'index.html': FAULTY, 'a.tsx': TSX });
    const html = await preparePatch(root, request({ rule: 'control-label', elementId: 'priority', accessibleName: 'Priority' }));
    expect(html.diff).toContain('+        <select aria-label="Priority" id="priority">');
    const tsx = await preparePatch(root, request({ path: 'a.tsx', rule: 'control-label', elementId: 'task-title', accessibleName: 'Title' }));
    expect(tsx.diff).toContain('+      <input aria-label="Title" id="task-title" type="text" />');
  });

  it.each<[string, Partial<PatchRequest>, string]>([
    ['a named button', { elementId: 'named' }, 'already has text'],
    ['a dynamic button', { elementId: 'dynamic' }, 'dynamic content'],
    ['spread attributes', { elementId: 'spread' }, 'spread'],
    ['an unsupported element', { elementId: 'clickable' }, 'does not support <div>'],
    ['the wrong rule', { elementId: 'save-task', rule: 'control-label' }, 'does not support <button>'],
    ['a missing element', { elementId: 'nope' }, 'found 0'],
  ])('refuses %s', async (_label, overrides, message) => {
    const root = await tempProject({ 'a.tsx': TSX });
    await expect(preparePatch(root, request({ path: 'a.tsx', ...overrides }))).rejects.toThrow(message);
  });

  it('refuses ambiguous or already labelled HTML', async () => {
    const root = await tempProject({
      'index.html': '<button id="save-task"></button><button id="save-task"></button><label for="x">X</label><input id="x"><button id="t" title="T"></button>',
    });
    await expect(preparePatch(root, request())).rejects.toThrow('found 2');
    await expect(preparePatch(root, request({ rule: 'control-label', elementId: 'x' }))).rejects.toThrow('already has a <label>');
    await expect(preparePatch(root, request({ elementId: 't' }))).rejects.toThrow('naming attribute');
  });

  it('refuses unsafe targets', async () => {
    const button = '<button id="save-task"></button>';
    const outside = await tempProject({ 'index.html': button });
    const root = await tempProject({ '.env': button, '.git/x.html': button, 'node_modules/x.html': button, 'a.ts': button, 'real/x.html': button });
    await linkDir(outside, path.join(root, 'escape'));
    await linkDir(path.join(root, 'real'), path.join(root, 'alias'));
    await writeFile(path.join(root, 'latin1.html'), Buffer.from([...Buffer.from(button), 0xe9]));
    for (const target of ['../index.html', path.join(outside, 'index.html'), 'escape/index.html', 'alias/x.html', '.env', '.git/x.html', 'node_modules/x.html', 'a.ts', 'latin1.html', 'real']) {
      await expect(preparePatch(root, request({ path: target })), target).rejects.toThrow(expect.objectContaining({ name: 'ToolFailure' }));
    }
  });

  it('accepts only names that cannot break out of the attribute', () => {
    for (const accessibleName of ['Save', 'Lưu công việc', 'Search (all)', 'A']) expect(() => request({ accessibleName })).not.toThrow();
    for (const accessibleName of ['', ' ', 'a"b', 'a<b', 'a&b', '{x}', 'a\nb', "a'b", 'a`b', 'x'.repeat(81)]) expect(() => request({ accessibleName })).toThrow();
  });

  it('marks a missing newline at the end of the file', () => {
    expect(unifiedDiff('f', 'a\nb', 'a\nc')).toBe('--- a/f\n+++ b/f\n@@ -1,2 +1,2 @@\n a\n-b\n\\ No newline at end of file\n+c\n\\ No newline at end of file\n');
  });
});
