import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

/** Creates an isolated temp workspace; callers must `await cleanup()`. */
export async function makeWorkspace(): Promise<{ base: string; cleanup: () => Promise<void> }> {
  const base = await mkdtemp(path.join(os.tmpdir(), 'mcp-audit-'));
  return { base, cleanup: () => rm(base, { recursive: true, force: true }) };
}

export async function writeFiles(base: string, files: Record<string, string>): Promise<void> {
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(base, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
}

/** Directory link that works on Windows without admin rights (junction) and on POSIX. */
export function linkDir(target: string, linkPath: string): Promise<void> {
  return symlink(target, linkPath, process.platform === 'win32' ? 'junction' : 'dir');
}

/** Hash of every path and file content under `dir`, used to prove tools are read-only. */
export async function treeHash(dir: string): Promise<string> {
  const hash = createHash('sha256');
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true }))
    .map((entry) => ({ entry, full: path.join(entry.parentPath, entry.name) }))
    .sort((a, b) => a.full.localeCompare(b.full));
  for (const { entry, full } of entries) {
    hash.update(path.relative(dir, full));
    if (entry.isFile()) hash.update(await readFile(full));
  }
  return hash.digest('hex');
}

export const FIXTURE_DIR = path.resolve(import.meta.dirname, '../fixtures/sample-app');

/** Canary written into runtime-only env files; it must never appear in any output. */
export const ENV_CANARY = 'CANARY_VALUE_MUST_NOT_LEAK_7f3a';

/**
 * Copies the committed fixture into `base/app` and adds runtime-only env files plus an
 * outside directory linked into the app, so the committed fixture is never touched.
 */
export async function prepareFixtureCopy(base: string): Promise<string> {
  const app = path.join(base, 'app');
  await cp(FIXTURE_DIR, app, { recursive: true });
  await writeFiles(base, {
    'app/.env': `VITE_FEED_API_KEY=${ENV_CANARY}\n`,
    'app/.env.local': `VITE_FEED_API_KEY=${ENV_CANARY}\n`,
    'app/node_modules/pkg/leak.js': "const k = 'AKIAIOSFODNN7EXAMPLE';\n",
    'outside/leak.ts': "export const token = 'sk_test_FAKEFAKEFAKEFAKE00000000';\n",
  });
  await linkDir(path.join(base, 'outside'), path.join(app, 'linked-outside'));
  return app;
}
