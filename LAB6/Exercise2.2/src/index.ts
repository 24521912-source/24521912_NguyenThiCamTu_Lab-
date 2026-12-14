// QA runner: npm run qa [-- --transport http]
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { cliPrompt } from './approval/cliPrompt.ts';
import { loadGeminiConfig } from './config/env.ts';
import { EXERCISE_ROOT } from './fixture/workspace.ts';
import { createGeminiModel } from './providers/gemini.ts';
import { createScriptedQaModel } from './providers/scriptedModel.ts';
import { runQaWorkflow } from './workflow/qaWorkflow.ts';

const transport = process.argv.includes('--transport') && process.argv[process.argv.indexOf('--transport') + 1] === 'http' ? 'http' : 'stdio';
const gemini = loadGeminiConfig();
const model = gemini ? createGeminiModel(new GoogleGenAI({ apiKey: gemini.apiKey }).models, gemini.model) : null;
if (!gemini) console.log('GEMINI_API_KEY not configured: using the DETERMINISTIC scripted model (not a live Gemini run).');

const controller = new AbortController();
process.once('SIGINT', () => controller.abort());

const report = await runQaWorkflow({
  model: model ?? createScriptedQaModel(),
  modelLabel: gemini ? { id: gemini.model, live: true } : { id: 'deterministic-qa-script', live: false },
  approve: cliPrompt(),
  transport,
  signal: controller.signal,
});

await mkdir(join(EXERCISE_ROOT, 'reports'), { recursive: true });
const file = join(EXERCISE_ROOT, 'reports', 'qa-report.json');
await writeFile(file, JSON.stringify(report, null, 2));
console.log('\n--- before (live browser_snapshot findings) ---');
console.log(JSON.stringify(report.before.findings, null, 2));
console.log('--- DevTools diagnostics (live) ---');
console.log(JSON.stringify({ ...report.diagnostics, url: undefined }, null, 2));
console.log('--- proposal ---');
console.log(report.agent.proposal?.diff ?? 'none');
console.log(`--- after (approval: ${report.approval}, applied: ${report.patchApplied}) ---`);
console.log(JSON.stringify(report.after.findings, null, 2));
console.log(`Report written to ${file}`);
