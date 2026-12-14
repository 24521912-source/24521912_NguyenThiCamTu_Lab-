import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuditError, resolveInside, resolveRoot, walk } from '../src/fsGuard.ts';
import { linkDir, makeWorkspace, writeFiles } from './helpers.ts';

let base: string;
let cleanup: () => Promise<void>;
let root: string;

beforeEach(async () => {
  ({ base, cleanup } = await makeWorkspace());
  await writeFiles(base, {
    'root/src/a.ts': 'export const a = 1;\n',
    'root/src/nested/b.tsx': 'export const b = 2;\n',
    'root/node_modules/pkg/index.js': 'ignored\n',
    'root/dist/out.js': 'ignored\n',
    'root/.git/config': 'ignored\n',
    'outside/private.txt': 'not for the auditor\n',
  });
  root = await resolveRoot(path.join(base, 'root'));
});

afterEach(() => cleanup());

describe('resolveInside', () => {
  it('resolves an in-root relative path to its real path', async () => {
    await expect(resolveInside(root, 'src')).resolves.toBe(path.join(root, 'src'));
    await expect(resolveInside(root, '.')).resolves.toBe(root);
  });

  it.each([
    ['../outside', 'traversal'],
    ['src/../../outside', 'traversal'],
    ['src\\..\\..\\outside', 'traversal'],
    ['C:\\Windows', 'Absolute'],
    ['/etc/passwd', 'Absolute'],
    ['src\0x', 'NUL'],
  ])('rejects %j', async (input, message) => {
    await expect(resolveInside(root, input)).rejects.toThrow(AuditError);
    await expect(resolveInside(root, input)).rejects.toThrow(message);
  });

  it('rejects a missing path with a recoverable AuditError', async () => {
    await expect(resolveInside(root, 'missing')).rejects.toThrow(/not found/);
  });

  it('rejects a symlink/junction that escapes the root', async () => {
    await linkDir(path.join(base, 'outside'), path.join(root, 'escape'));
    await expect(resolveInside(root, 'escape')).rejects.toThrow(/outside the audit root/);
  });

  it('rejects a missing audit root', async () => {
    await expect(resolveRoot(path.join(base, 'nope'))).rejects.toThrow(AuditError);
  });
});

describe('walk', () => {
  it('lists files with safe relative paths and skips excluded folders', async () => {
    const result = await walk(root, root);
    expect(result.files.map((f) => f.relative)).toEqual(['src/a.ts', 'src/nested/b.tsx']);
    expect(result.truncated).toBe(false);
  });

  it('never follows symlinks/junctions, even ones pointing outside', async () => {
    await linkDir(path.join(base, 'outside'), path.join(root, 'escape'));
    const result = await walk(root, root);
    expect(result.skippedSymlinks).toBe(1);
    expect(result.files.some((f) => f.relative.includes('private'))).toBe(false);
  });

  it('enforces file count, file size and depth limits', async () => {
    expect(await walk(root, root, { maxFiles: 1, maxFileBytes: 1024, maxDepth: 8 })).toMatchObject({
      truncated: true,
      files: [{ relative: 'src/a.ts' }],
    });
    expect(await walk(root, root, { maxFiles: 10, maxFileBytes: 5, maxDepth: 8 })).toMatchObject({
      files: [],
      skippedOversized: 2,
    });
    const shallow = await walk(root, root, { maxFiles: 10, maxFileBytes: 1024, maxDepth: 1 });
    expect(shallow.files.map((f) => f.relative)).toEqual(['src/a.ts']);
    expect(shallow.truncated).toBe(true);
  });

  it('accepts a single file as the start path', async () => {
    const file = await resolveInside(root, 'src/a.ts');
    expect((await walk(root, file)).files.map((f) => f.relative)).toEqual(['src/a.ts']);
  });
});
