import { describe, expect, it } from 'vitest';
import { cliPrompt } from '../../src/approval/cliPrompt.ts';
import type { PatchProposal } from '../../src/patch/patch.ts';

const proposal: PatchProposal = {
  id: 'p1', path: 'index.html', find: 'a', replace: 'b', reason: 'r', expectedChecks: ['c'],
  baseSha256: '0'.repeat(64), patchSha256: 'abcdef0123'.padEnd(64, '0'), diff: '-a\n+b',
};

describe('cliPrompt', () => {
  it('never auto-approves when stdin is not interactive', async () => {
    const original = process.stdin.isTTY;
    Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true });
    try {
      expect(await cliPrompt()(proposal)).toBe('cancelled');
    } finally {
      Object.defineProperty(process.stdin, 'isTTY', { value: original, configurable: true });
    }
  });
});
