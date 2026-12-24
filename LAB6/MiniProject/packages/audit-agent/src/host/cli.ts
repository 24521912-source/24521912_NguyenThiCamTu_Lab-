// QA agent CLI. Usage: npm run agent -- --url <page> --source <file> [--root <project>] [--scripted], or npm run agent:demo
import { parseArgs } from 'node:util';
import type { LanguageModel } from 'ai';
import { loadProviderModel } from '../agent/provider.ts';
import { runQaAgent } from '../agent/runAgent.ts';
import { createScriptedModel } from '../agent/scriptedModel.ts';
import { parseAllowedOrigins } from '@s3t/mcp-audit-server/security/allowedOrigins';
import { resolveRoot } from '@s3t/mcp-audit-server/security/projectRoot';
import { startDemoSite, type DemoSite } from './demo.ts';
import { printable, terminalPrompt } from './terminalPrompt.ts';

const USAGE = `Usage:
  npm run agent:demo                               disposable faulty page, scripted model
  npm run agent -- --url <page> --source <file>    live model configured in packages/audit-agent/.env
--source is relative to --root, which is the current folder by default.
Add --scripted to use the deterministic scripted model instead of a live one.`;

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: { url: { type: 'string' }, root: { type: 'string', default: '.' }, source: { type: 'string' }, demo: { type: 'boolean' }, scripted: { type: 'boolean' } },
  });
  let demo: DemoSite | undefined;
  try {
    if (values.demo) demo = await startDemoSite();
    const { url, root, source } = demo ?? values;
    if (!url || !root || !source || !URL.canParse(url)) throw new Error(USAGE);
    parseAllowedOrigins(new URL(url).origin);
    const target = { url, source, root: await resolveRoot(root) };

    let model: LanguageModel;
    if (values.demo || values.scripted) {
      model = createScriptedModel(target);
      console.log('Model: deterministic script. This is not a live model run.');
    } else {
      const provider = loadProviderModel();
      if (!provider) throw new Error('No live model is configured. Set GEMINI_API_KEY and GEMINI_MODEL in packages/audit-agent/.env, or add --scripted.');
      model = provider.model;
      console.log(`Model: ${provider.id} (live provider)`);
    }
    console.log(`Page: ${url}\nProject root: ${target.root}`);

    const interrupt = new AbortController();
    process.once('SIGINT', () => interrupt.abort());
    const result = await runQaAgent({ ...target, model, ask: terminalPrompt(), signal: interrupt.signal, onServerLog: (text) => process.stderr.write(text) });

    console.log(`\n=== Result: ${result.outcome} ===`);
    console.log(`Stopped: ${result.stopReason} after ${result.stepsUsed} of 15 steps. Tools: ${result.toolCalls.join(', ') || 'none'}`);
    for (const patch of result.patches) {
      const check = patch.verification;
      const detail = check ? ('reason' in check ? `re-audit failed: ${check.reason}` : `re-audit: ${check.status}, ${check.remainingViolations} violation(s) left`) : (patch.reason ?? 'not applied');
      console.log(printable(`- ${patch.path || 'patch'}: ${patch.decision}, ${patch.applied ? 'applied' : 'not applied'} (${detail})`));
    }
    if (result.error) console.log(printable(`Error: ${result.error}`));
    console.log(printable(`\nModel report (unverified text):\n${result.modelReport || '(none)'}`));
    return ['no-change', 'approval-denied', 'applied-verified', 'applied-remaining-defects'].includes(result.outcome) ? 0 : 1;
  } finally {
    await demo?.close();
  }
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Unexpected error.');
  process.exitCode = 1;
}
