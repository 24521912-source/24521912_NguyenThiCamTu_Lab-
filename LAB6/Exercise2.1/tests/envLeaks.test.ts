import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkEnvLeaks, envLeakReportSchema } from '../src/envLeaks.ts';
import { resolveRoot } from '../src/fsGuard.ts';
import { ENV_CANARY, makeWorkspace, prepareFixtureCopy, treeHash } from './helpers.ts';

let cleanup: () => Promise<void>;
let root: string;

beforeEach(async () => {
  const workspace = await makeWorkspace();
  cleanup = workspace.cleanup;
  root = await resolveRoot(await prepareFixtureCopy(workspace.base));
});

afterEach(() => cleanup());

describe('checkEnvLeaks', () => {
  it('reports planted secrets and the Heroku URL by location and rule only', async () => {
    const report = await checkEnvLeaks(root, '.');
    expect(envLeakReportSchema.parse(report)).toEqual(report);
    expect(report.findings).toEqual([
      { file: 'src/config.ts', line: 2, column: 32, ruleId: 'aws-access-key-id' },
      { file: 'src/config.ts', line: 3, column: 27, ruleId: 'stripe-secret-key' },
      { file: 'src/config.ts', line: 5, column: 3, ruleId: 'hardcoded-credential' },
      { file: 'src/config.ts', line: 6, column: 13, ruleId: 'obsolete-heroku-url' },
    ]);
    expect(report.clean).toBe(false);
  });

  it('reports env files by name and ignore status without reading values', async () => {
    const report = await checkEnvLeaks(root, '.');
    expect(report.envFiles).toEqual([
      { file: '.env', gitignored: false },
      { file: '.env.local', gitignored: true },
    ]);
  });

  it('never discloses matched values or env contents', async () => {
    const json = JSON.stringify(await checkEnvLeaks(root, '.'));
    for (const secret of [ENV_CANARY, 'AKIAIOSFODNN7EXAMPLE', 'sk_test_', 'fake-api-key', 'herokuapp']) {
      expect(json).not.toContain(secret);
    }
  });

  it('skips dependencies and symlinked folders outside the root', async () => {
    const report = await checkEnvLeaks(root, '.');
    expect(report.findings.some((f) => f.file.startsWith('node_modules') || f.file.startsWith('linked'))).toBe(false);
    expect(report.skippedSymlinks).toBe(1);
  });

  it('returns a clean report for a folder without leaks (negative case)', async () => {
    const report = await checkEnvLeaks(root, 'src/api');
    expect(report).toMatchObject({ scannedPath: 'src/api', scannedFiles: 1, findings: [], envFiles: [], clean: true });
  });

  it('honours file limits and reports truncation', async () => {
    const report = await checkEnvLeaks(root, '.', { maxFiles: 2, maxFileBytes: 1024, maxDepth: 8 });
    expect(report.truncated).toBe(true);
  });

  it('rejects paths outside the root and missing paths', async () => {
    await expect(checkEnvLeaks(root, '../outside')).rejects.toThrow(/traversal/);
    await expect(checkEnvLeaks(root, 'linked-outside')).rejects.toThrow(/outside the audit root/);
    await expect(checkEnvLeaks(root, 'missing')).rejects.toThrow(/not found/);
  });

  it('does not modify the scanned tree', async () => {
    const before = await treeHash(root);
    await checkEnvLeaks(root, '.');
    expect(await treeHash(root)).toBe(before);
  });
});
