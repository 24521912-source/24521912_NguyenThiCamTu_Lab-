import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { LanguageModelV4 } from '@ai-sdk/provider';
import type { Decision } from '../../src/approval/gate.ts';
import { PRISTINE_FIXTURE_DIR } from '../../src/fixture/workspace.ts';
import { createScriptedQaModel } from '../../src/providers/scriptedModel.ts';
import { runQaWorkflow, type QaWorkflowOptions } from '../../src/workflow/qaWorkflow.ts';

// Live MCP servers + deterministic scripted model + simulated human decision. Not a live Gemini test.
let workDir: string;
let lines: string[];
beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), 'ex22-e2e-'));
  lines = [];
});
afterEach(() => rm(workDir, { recursive: true, force: true }));

const run = (approve: QaWorkflowOptions['approve'], extra: Partial<QaWorkflowOptions> = {}) =>
  runQaWorkflow({
    model: createScriptedQaModel(),
    modelLabel: { id: 'deterministic-qa-script', live: false },
    approve,
    workDir,
    log: (line) => lines.push(line),
    ...extra,
  });

const human = (decision: Decision) => async () => decision;
const pristine = () => readFile(join(PRISTINE_FIXTURE_DIR, 'index.html'), 'utf8');
const pids = () => lines.flatMap((l) => [...l.matchAll(/pid=(\d+)/g)].map((m) => Number(m[1])));
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe('QA workflow against live Playwright MCP and Chrome DevTools MCP', () => {
  it('approve: applies the exact patch and the re-run snapshot shows a named button', async () => {
    const seen: string[] = [];
    const report = await run(async (proposal) => {
      seen.push(proposal.diff);
      return 'approved';
    });
    expect(report.before.findings).toEqual([expect.objectContaining({ role: 'button', issue: 'missing-accessible-name' })]);
    expect(report.diagnostics.consoleErrors.some((e) => e.startsWith('Seeded fixture error'))).toBe(true);
    expect(report.diagnostics.failedRequests.some((r) => r.url.endsWith('/api/missing-feed'))).toBe(true);
    expect(report.diagnostics.unavailableMetrics).toContain('INP');
    expect(report.agent.stopReason).toBe('approval-required');
    expect(report.agent.steps).toBeLessThanOrEqual(20);
    expect(seen[0]).toContain('aria-label="Like"');
    expect(report.approval).toBe('approved');
    expect(report.patchApplied).toBe(true);
    expect(report.after.findings).toEqual([]);
    expect(report.after.snapshot).toContain('button "Like"');
    expect(await readFile(join(workDir, 'index.html'), 'utf8')).toBe((await pristine()).replace('class="icon-button">', 'class="icon-button" aria-label="Like">'));
    expect(await pristine()).not.toContain('aria-label="');
    expect(pids().length).toBe(2);
    expect(pids().some(alive)).toBe(false);
  });

  it('deny over Streamable HTTP: nothing is written and the finding remains', async () => {
    const report = await run(human('denied'), { transport: 'http' });
    expect(report.mcpTransport).toBe('http');
    expect(report.approval).toBe('denied');
    expect(report.patchApplied).toBe(false);
    expect(await readFile(join(workDir, 'index.html'), 'utf8')).toBe(await pristine());
    expect(report.after.findings).toHaveLength(1);
  });

  it('step exhaustion with live tools: stops at the budget without requesting approval', async () => {
    const looping: LanguageModelV4 = {
      ...createScriptedQaModel(),
      async doGenerate() {
        return {
          content: [{ type: 'tool-call', toolCallId: crypto.randomUUID(), toolName: 'browser_snapshot', input: '{}' }],
          finishReason: { unified: 'tool-calls', raw: 'loop' },
          usage: { inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 0, text: 0, reasoning: 0 } },
          warnings: [],
        };
      },
    };
    const report = await run(human('approved'), { model: looping, maxSteps: 4 });
    expect(report.agent).toMatchObject({ stopReason: 'step-budget', steps: 4 });
    expect(report.approval).toBe('not-requested');
    expect(await readFile(join(workDir, 'index.html'), 'utf8')).toBe(await pristine());
  });

  it('cleans up the fixture server and MCP subprocesses when the run fails', async () => {
    const broken: LanguageModelV4 = {
      ...createScriptedQaModel(),
      async doGenerate() {
        throw new Error('provider exploded');
      },
    };
    await expect(run(human('approved'), { model: broken })).rejects.toThrow(/provider exploded/);
    const origin = /at (http:\/\/127\.0\.0\.1:\d+)/.exec(lines[0] ?? '')?.[1];
    expect(origin).toBeDefined();
    await expect(fetch(`${origin}/`)).rejects.toThrow();
    expect(pids().length).toBe(2);
    expect(pids().some(alive)).toBe(false);
  });
});
