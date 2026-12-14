import { createInterface } from 'node:readline/promises';
import type { Decision, HumanPrompt } from './gate.ts';

/**
 * Terminal approval: the human must type "approve <first 8 hex chars of the patch hash>".
 * Non-interactive sessions are never auto-approved.
 */
export function cliPrompt(timeoutMs = 120_000): HumanPrompt {
  return async (proposal, signal): Promise<Decision> => {
    if (!process.stdin.isTTY) {
      console.log('Approval required but stdin is not interactive: treating as cancelled.');
      return 'cancelled';
    }
    const code = proposal.patchSha256.slice(0, 8);
    console.log('\n=== Human approval required (applyPatch) ===');
    console.log(`Target: ${proposal.path}\nReason: ${proposal.reason}\nExpected checks: ${proposal.expectedChecks.join('; ')}`);
    console.log(proposal.diff);
    console.log(`Base file sha256: ${proposal.baseSha256}\nPatch sha256: ${proposal.patchSha256}`);
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const timeout = AbortSignal.timeout(timeoutMs);
    try {
      const answer = await rl.question(`Type "approve ${code}" to apply, anything else denies: `, {
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      return answer.trim() === `approve ${code}` ? 'approved' : 'denied';
    } catch {
      return 'cancelled';
    } finally {
      rl.close();
    }
  };
}
