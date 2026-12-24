import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveInside, resolveRoot, walk } from '../../src/security/projectRoot.ts';
import { linkDir, tempProject } from '../helpers.ts';

describe('project root confinement', () => {
  it('resolves files inside the root, including names that start with dots', async () => {
    const root = await tempProject({ 'src/a.ts': '', '..odd/b.ts': '' });
    expect(await resolveInside(root, 'src/a.ts')).toBe(path.join(root, 'src', 'a.ts'));
    expect(await resolveInside(root, '..odd/b.ts')).toBe(path.join(root, '..odd', 'b.ts'));
  });

  it.each(['../x', 'src/../../x', 'src\\..\\..\\x', '/etc/passwd', 'C:\\Windows', 'C:x', '\\\\host\\share', 'a\0b', 'missing.ts'])(
    'rejects %j',
    async (input) => {
      const root = await tempProject({ 'src/a.ts': '' });
      await expect(resolveInside(root, input)).rejects.toThrow(expect.objectContaining({ name: 'ToolFailure' }));
    },
  );

  it('rejects links that escape the root and never walks them', async () => {
    const outside = await tempProject({ 'secret.ts': 'x' });
    const root = await tempProject({ 'a.ts': '', 'node_modules/p/i.js': '', '.git/config': '' });
    await linkDir(outside, path.join(root, 'link'));
    await expect(resolveInside(root, 'link/secret.ts')).rejects.toThrow('outside the project root');
    const result = await walk(root, root);
    expect(result.files.map((f) => f.relative)).toEqual(['a.ts']);
    expect(result.skippedSymlinks).toBe(1);
  });

  it('bounds the walk and rejects a root that is not a directory', async () => {
    const root = await tempProject({ 'a.ts': '', 'b.ts': '', 'big.ts': 'x'.repeat(50) });
    const limits = { maxFiles: 1, maxFileBytes: 10, maxDepth: 1 };
    expect(await walk(root, root, limits)).toMatchObject({ truncated: true, files: [{ relative: 'a.ts' }] });
    await expect(resolveRoot(path.join(root, 'a.ts'))).rejects.toThrow('not a directory');
    await expect(resolveRoot(path.join(root, 'none'))).rejects.toThrow('does not exist');
  });
});
