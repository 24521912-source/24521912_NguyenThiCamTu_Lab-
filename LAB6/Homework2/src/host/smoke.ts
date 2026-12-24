// Optional live-provider check: npm run smoke:provider. It denies every patch, so it never changes a file.
import { loadProviderModel } from '../agent/provider.ts';
import { runQaAgent } from '../agent/runAgent.ts';
import { startDemoSite } from './demo.ts';
import { printable } from './terminalPrompt.ts';

const provider = loadProviderModel();
if (!provider) {
  console.log('SKIPPED: GEMINI_API_KEY and GEMINI_MODEL are not set. The live provider is not verified.');
} else {
  const site = await startDemoSite();
  try {
    const result = await runQaAgent({ ...site, model: provider.model, ask: async () => false });
    const passed = result.stopReason === 'completed' && ['scan_env_secrets', 'audit_wcag_route'].every((name) => result.toolCalls.includes(name));
    console.log(printable(JSON.stringify({ model: provider.id, ...result }, null, 2)));
    console.log(passed ? 'PASSED: the live model used both read-only tools.' : 'FAILED: see the result above.');
    process.exitCode = passed ? 0 : 1;
  } finally {
    await site.close();
  }
}
