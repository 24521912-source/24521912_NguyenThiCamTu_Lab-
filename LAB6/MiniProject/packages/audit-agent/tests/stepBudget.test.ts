import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { runQaAgent } from '../src/agent/runAgent.ts';
import { MAX_STEPS, StepBudget } from '../src/agent/stepBudget.ts';
import type { AskHuman } from '../src/host/approvalHost.ts';
import { serve, tempProject } from '../../mcp-audit-server/tests/helpers.ts';
import { fakeModel, toolCall } from './fakeModel.ts';

const SOURCE = '<!doctype html><title>t</title><h1>x</h1><button id="save"></button>\n';
const scan = () => [toolCall('scan_env_secrets', { path: 'index.html' })];
const patch = () => [toolCall('propose_a11y_patch', { path: 'index.html', rule: 'button-name', elementId: 'save', accessibleName: 'Save' })];

async function run(turns: Parameters<typeof fakeModel>[0], ask: AskHuman) {
  const root = await tempProject({ 'index.html': SOURCE });
  const source = () => readFile(path.join(root, 'index.html'), 'utf8');
  const origin = await serve((_request, response) => void source().then((page) => response.setHeader('content-type', 'text/html').end(page)));
  const model = fakeModel(turns);
  const result = await runQaAgent({ root, url: `${origin}/`, source: 'index.html', model, ask });
  return { result, modelCalls: model.doGenerateCalls.length, source: await source() };
}

describe('15-step limit', () => {
  it('counts to exactly 15', () => {
    const budget = new StepBudget();
    for (let i = 0; i < MAX_STEPS; i += 1) budget.take();
    expect(budget).toMatchObject({ used: 15, remaining: 0 });
    expect(() => budget.take()).toThrow('15 steps');
  });

  it('never runs a 16th step for a model that does not stop', async () => {
    const { result, modelCalls } = await run([scan], async () => true);
    expect(modelCalls).toBe(15);
    expect(result).toMatchObject({ outcome: 'step-limit', stopReason: 'step-limit', stepsUsed: 15 });
  });

  it('does not reset after an approval and charges the re-audit', async () => {
    const { result, modelCalls, source } = await run([...Array.from({ length: 9 }, () => scan), patch, scan], async () => true);
    expect(modelCalls).toBe(14);
    expect(result).toMatchObject({ stopReason: 'step-limit', stepsUsed: 15, outcome: 'applied-verified' });
    expect(source).toContain('aria-label="Save"');
  });

  it('refuses a patch without asking when no step is left to verify it', async () => {
    const ask = vi.fn<AskHuman>(async () => true);
    const { result, source } = await run([...Array.from({ length: 13 }, () => scan), patch], ask);
    expect(ask).not.toHaveBeenCalled();
    expect(result).toMatchObject({ outcome: 'step-limit', stepsUsed: 14, patches: [{ decision: 'refused', applied: false }] });
    expect(source).toBe(SOURCE);
  });

  it('still accepts a patch when exactly two steps are left', async () => {
    const { result } = await run([...Array.from({ length: 12 }, () => scan), patch, 'done'], async () => true);
    expect(result).toMatchObject({ outcome: 'applied-verified', stopReason: 'completed', stepsUsed: 15 });
  });
});
