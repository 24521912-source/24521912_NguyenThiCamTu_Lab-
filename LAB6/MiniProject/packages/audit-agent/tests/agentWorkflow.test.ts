import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { LanguageModel } from 'ai';
import { describe, expect, it } from 'vitest';
import { runQaAgent } from '../src/agent/runAgent.ts';
import type { AskHuman } from '../src/host/approvalHost.ts';
import { serve, tempProject } from '../../mcp-audit-server/tests/helpers.ts';
import { fakeModel, toolCall } from './fakeModel.ts';

const page = (body: string) => `<!doctype html><title>t</title><h1>x</h1>${body}\n`;
const ONE = page('<button id="save"></button>');
const TWO = page('<button id="save"></button><button id="close"></button>');
const patch = (elementId = 'save') => toolCall('propose_a11y_patch', { path: 'index.html', rule: 'button-name', elementId, accessibleName: 'Save' });

async function run(html: string, model: LanguageModel, ask: AskHuman, options: { stale?: boolean; segmentTimeoutMs?: number } = {}) {
  const root = await tempProject({ 'index.html': html });
  const source = () => readFile(path.join(root, 'index.html'), 'utf8');
  const log: string[] = [];
  const origin = await serve((request, response) => {
    if (request.url === '/') log.push('page');
    void source().then((current) => response.setHeader('content-type', 'text/html').end(options.stale ? html : current));
  });
  const result = await runQaAgent({
    root,
    url: `${origin}/`,
    source: 'index.html',
    model,
    ask: async (candidate) => {
      log.push('ask');
      return ask(candidate);
    },
    ...(options.segmentTimeoutMs ? { segmentTimeoutMs: options.segmentTimeoutMs } : {}),
  });
  return { result, log, source: await source() };
}

describe('run outcomes', () => {
  it('applies after approval and only then re-audits the live page', async () => {
    const { result, log, source } = await run(ONE, fakeModel([[patch()], 'done']), async () => true);
    expect(log).toEqual(['ask', 'page']);
    expect(result).toMatchObject({
      outcome: 'applied-verified',
      stopReason: 'completed',
      stepsUsed: 3,
      patches: [{ decision: 'approved', applied: true, verification: { status: 'fixed', remainingViolations: 0 } }],
      modelReport: 'done',
    });
    expect(source).toContain('aria-label="Save"');
  });

  it('reports defects that remain after a verified patch', async () => {
    const { result } = await run(TWO, fakeModel([[patch()], 'all fixed!']), async () => true);
    expect(result).toMatchObject({ outcome: 'applied-remaining-defects', patches: [{ verification: { remainingViolations: 1 } }] });
  });

  it('reports a denial and leaves the source and page alone', async () => {
    const { result, log, source } = await run(ONE, fakeModel([[patch()], 'done']), async () => false);
    expect(log).toEqual(['ask']);
    expect(result).toMatchObject({ outcome: 'approval-denied', patches: [{ decision: 'denied', applied: false }] });
    expect(source).toBe(ONE);
  });

  it('reports a failed verification when the running page still serves the old source', async () => {
    const { result, source } = await run(ONE, fakeModel([[patch()], 'done']), async () => true, { stale: true });
    expect(result).toMatchObject({ outcome: 'verification-failed', patches: [{ applied: true, verification: { status: 'still-present' } }] });
    expect(source).not.toBe(ONE);
  });

  it('reviews only one of several patches requested in the same step', async () => {
    const { result, log } = await run(TWO, fakeModel([[patch('save'), patch('close')], 'done']), async () => true);
    expect(log.filter((entry) => entry === 'ask')).toHaveLength(1);
    expect(result.patches.map((p) => p.decision)).toEqual(['approved', 'refused']);
  });

  it('reports no change, provider errors and timeouts separately', async () => {
    expect((await run(ONE, fakeModel(['nothing to do']), async () => true)).result).toMatchObject({ outcome: 'no-change', stopReason: 'completed' });
    const failing = fakeModel([
      () => {
        throw new Error('provider down');
      },
    ]);
    expect((await run(ONE, failing, async () => true)).result).toMatchObject({ outcome: 'incomplete', stopReason: 'error', error: 'provider down' });
    const hanging = { ...fakeModel(['x']), doGenerate: ({ abortSignal }: { abortSignal?: AbortSignal }) => new Promise((_resolve, reject) => abortSignal?.addEventListener('abort', () => reject(abortSignal.reason))) };
    expect((await run(ONE, hanging as unknown as LanguageModel, async () => true, { segmentTimeoutMs: 300 })).result).toMatchObject({ outcome: 'incomplete', stopReason: 'timeout' });
  });

  it('keeps an applied patch in the result when the provider fails afterwards', async () => {
    const model = fakeModel([
      [patch()],
      () => {
        throw new Error('provider down');
      },
    ]);
    const { result, source } = await run(ONE, model, async () => true);
    expect(result).toMatchObject({ outcome: 'applied-verified', stopReason: 'error', patches: [{ applied: true }] });
    expect(source).not.toBe(ONE);
  });
});

describe('CLI', () => {
  const cli = (...args: string[]) =>
    spawnSync(process.execPath, [path.join(import.meta.dirname, '../src/host/cli.ts'), ...args], {
      encoding: 'utf8',
      input: 'approve\ny\n',
      env: { ...process.env, GEMINI_API_KEY: '', GEMINI_MODEL: '' },
    });

  it('denies every patch when its input is not a terminal', () => {
    const { stdout, status } = cli('--demo');
    expect(stdout).toContain('not a live model run');
    expect(stdout).toContain('Result: approval-denied');
    expect(stdout).not.toContain(', applied');
    expect(status).toBe(0);
  });

  it('fails clearly without arguments, a local URL or a provider', async () => {
    const root = await tempProject({ 'index.html': ONE });
    expect(cli()).toMatchObject({ status: 1, stderr: expect.stringContaining('Usage') });
    expect(cli('--url', 'http://example.com/', '--root', root, '--source', 'index.html').stderr).toContain('loopback');
    expect(cli('--url', 'http://127.0.0.1:1/', '--root', root, '--source', 'index.html').stderr).toContain('No live model is configured');
  });
});
