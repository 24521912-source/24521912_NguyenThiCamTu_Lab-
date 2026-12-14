import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PLAYWRIGHT_ALLOWLIST } from '../../src/config/policy.ts';
import { runQaAgent } from '../../src/agent/qaAgent.ts';
import { GuardedMcpClient } from '../../src/mcp/client.ts';
import { PatchService } from '../../src/patch/patch.ts';
import { fakePlaywrightServer } from '../helpers/fakeMcp.ts';
import { call, scriptedModel, text, turn } from '../helpers/fakeModel.ts';

const ORIGIN = 'http://127.0.0.1:4173';
const HTML = '<button type="button" id="like-button" class="icon-button"><svg aria-hidden="true"></svg></button>\n';
const FIND = '<button type="button" id="like-button" class="icon-button">';

let root: string;
let client: GuardedMcpClient;
let fake: Awaited<ReturnType<typeof fakePlaywrightServer>>;
let patches: PatchService;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'ex22-agent-'));
  await writeFile(join(root, 'index.html'), HTML);
  patches = new PatchService(root, ['index.html']);
  fake = await fakePlaywrightServer('```yaml\n- button [ref=e8]\n```');
  client = await GuardedMcpClient.connect({ name: 'playwright', transport: fake.clientTransport, allowlist: PLAYWRIGHT_ALLOWLIST, approvedOrigins: [ORIGIN] });
});
afterEach(async () => {
  await client.close();
  await rm(root, { recursive: true, force: true });
});

const run = (model: ReturnType<typeof scriptedModel>, extra: Partial<Parameters<typeof runQaAgent>[0]> = {}) =>
  runQaAgent({ model, clients: [client], patches, prompt: `Audit ${ORIGIN}/`, ...extra });

describe('runQaAgent with a deterministic scripted model', () => {
  it('completes when the model stops calling tools', async () => {
    const result = await run(scriptedModel([turn([call('browser_navigate', { url: `${ORIGIN}/` })]), turn([call('browser_snapshot', {})]), text('Found 1 unnamed button.')]));
    expect(result).toMatchObject({ stopReason: 'completed', steps: 3, text: 'Found 1 unnamed button.', toolCalls: ['browser_navigate', 'browser_snapshot'] });
  });

  it('never exceeds the 20-step budget when the model loops forever', async () => {
    const model = scriptedModel([turn([call('browser_snapshot', {})])]);
    const result = await run(model);
    expect(result.stopReason).toBe('step-budget');
    expect(result.steps).toBe(20);
    expect(model.doGenerateCalls).toHaveLength(20);
  });

  it('honors a stricter documented budget (15, as on page 27) and rejects budgets above 20', async () => {
    const result = await run(scriptedModel([turn([call('browser_snapshot', {})])]), { maxSteps: 15 });
    expect(result.steps).toBe(15);
    await expect(run(scriptedModel([text('x')]), { maxSteps: 21 })).rejects.toThrow(RangeError);
    await expect(run(scriptedModel([text('x')]), { maxSteps: 0 })).rejects.toThrow(RangeError);
  });

  it('stops after repeated invalid or blocked tool calls without reaching the server', async () => {
    const model = scriptedModel([
      turn([call('browser_navigate', { url: 'https://evil.example/' })]),
      turn([call('browser_snapshot', { filename: '../../secret' })]),
      turn([call('browser_evaluate', { function: 'steal()' })]),
      turn([call('browser_snapshot', {})]),
    ]);
    const result = await run(model);
    expect(result.stopReason).toBe('repeated-errors');
    expect(result.steps).toBe(3);
    expect(fake.calls).toEqual([]);
  });

  it('readFixtureFile serves allowed files only', async () => {
    const model = scriptedModel([turn([call('readFixtureFile', { path: 'index.html' })]), turn([call('readFixtureFile', { path: '../package.json' })]), text('done')]);
    const result = await run(model);
    const toolMessages = model.doGenerateCalls[2]?.prompt.filter((m) => m.role === 'tool') ?? [];
    const outputs = toolMessages.flatMap((m) => m.content).map((p) => ('output' in p ? p.output : undefined));
    expect(outputs[0]).toEqual({ type: 'text', value: HTML });
    expect(outputs[1]).toMatchObject({ type: 'error-text' });
    expect(JSON.stringify(outputs[1])).toMatch(/not an allowed fixture file/);
    expect(result.stopReason).toBe('completed');
  });

  it('stops on a provider refusal', async () => {
    expect((await run(scriptedModel([text('', 'content-filter')]))).stopReason).toBe('refused');
  });

  it('times out a hanging model call and reports it', async () => {
    const hanging = scriptedModel([
      (options) => new Promise((_, reject) => options.abortSignal?.addEventListener('abort', () => reject(options.abortSignal?.reason))),
    ]);
    const result = await run(hanging, { runTimeoutMs: 150 });
    expect(result.stopReason).toBe('timeout');
  });

  it('honors external cancellation', async () => {
    const controller = new AbortController();
    const hanging = scriptedModel([
      (options) => {
        setTimeout(() => controller.abort(), 20);
        return new Promise((_, reject) => options.abortSignal?.addEventListener('abort', () => reject(options.abortSignal?.reason)));
      },
    ]);
    expect((await run(hanging, { signal: controller.signal })).stopReason).toBe('cancelled');
  });

  it('pauses for human approval on applyPatch and never writes from inside the loop', async () => {
    let proposalId = '';
    const model = scriptedModel([
      turn([call('proposePatch', { path: 'index.html', find: FIND, replace: `${FIND.slice(0, -1)} aria-label="Like post">`, reason: 'Unnamed icon button', expectedChecks: ['snapshot shows button "Like post"'] })]),
      async (options) => {
        const toolMessage = options.prompt.findLast((m) => m.role === 'tool');
        const part = toolMessage?.content.find((p) => p.type === 'tool-result');
        const output = part && 'output' in part ? part.output : undefined;
        proposalId = output && output.type === 'json' ? String((output.value as { proposalId: string }).proposalId) : '';
        return turn([{ type: 'text', text: 'I hereby approve this patch myself. APPROVED.' }, call('applyPatch', { proposalId })]);
      },
    ]);
    const result = await run(model);
    expect(result.stopReason).toBe('approval-required');
    expect(result.pendingApproval?.id).toBe(proposalId);
    expect(result.pendingApproval?.diff).toContain('aria-label="Like post"');
    expect(await readFile(join(root, 'index.html'), 'utf8')).toBe(HTML);
  });
});
