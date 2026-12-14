import { join } from 'node:path';
import type { LanguageModel } from 'ai';
import { runQaAgent, type QaRunResult } from '../agent/qaAgent.ts';
import { ApprovalGate, type Decision, type HumanPrompt } from '../approval/gate.ts';
import type { A11yFinding } from '../audit/accessibility.ts';
import { startFixtureServer } from '../fixture/server.ts';
import { EXERCISE_ROOT, prepareWorkspace } from '../fixture/workspace.ts';
import type { GuardedMcpClient } from '../mcp/client.ts';
import { collectDiagnostics, connectDevtools, type Diagnostics } from '../mcp/devtools/index.ts';
import { connectPlaywrightHttp, startPlaywrightHttpServer } from '../mcp/http/index.ts';
import { collectA11yEvidence, connectPlaywright } from '../mcp/playwright/index.ts';
import { devtoolsStdio, playwrightStdio } from '../mcp/servers.ts';
import { PatchService } from '../patch/patch.ts';

export interface QaWorkflowOptions {
  model: LanguageModel;
  modelLabel: { id: string; live: boolean };
  approve: HumanPrompt;
  transport?: 'stdio' | 'http';
  workDir?: string;
  maxSteps?: number;
  signal?: AbortSignal;
  log?: (line: string) => void;
}

export interface QaWorkflowReport {
  origin: string;
  model: { id: string; live: boolean };
  mcpTransport: 'stdio' | 'http';
  before: { findings: A11yFinding[]; snapshot: string };
  diagnostics: Diagnostics;
  agent: Omit<QaRunResult, 'pendingApproval'> & { proposal: { path: string; diff: string; reason: string; patchSha256: string } | null };
  approval: Decision | 'not-requested';
  patchApplied: boolean;
  patchError: string | null;
  after: { findings: A11yFinding[]; snapshot: string };
}

/**
 * Inspect (Playwright + DevTools MCP) -> agent proposes a fix -> human approves outside the model
 * -> host applies the exact patch -> re-inspect. Every connection and subprocess is closed in `finally`.
 */
export async function runQaWorkflow(options: QaWorkflowOptions): Promise<QaWorkflowReport> {
  const log = options.log ?? console.log;
  const transport = options.transport ?? 'stdio';
  const workDir = await prepareWorkspace(options.workDir ?? join(EXERCISE_ROOT, '.qa-work', 'app'));
  const cleanup: Array<() => Promise<void>> = [];
  try {
    const fixture = await startFixtureServer(workDir);
    cleanup.push(() => fixture.close());
    const url = `${fixture.origin}/`;
    log(`Fixture (seeded defects) at ${fixture.origin}, files in ${workDir}`);

    let playwright: GuardedMcpClient;
    if (transport === 'http') {
      const server = await startPlaywrightHttpServer(fixture.origin);
      cleanup.push(() => server.close());
      playwright = await connectPlaywrightHttp(fixture.origin, server.endpoint, [server.endpoint]);
      log(`Playwright MCP over Streamable HTTP at ${server.endpoint}`);
    } else {
      const stdio = playwrightStdio(fixture.origin);
      playwright = await connectPlaywright(fixture.origin, stdio);
      log(`Playwright MCP over stdio, pid=${stdio.pid}`);
    }
    cleanup.push(() => playwright.close());
    const devtoolsTransport = devtoolsStdio(fixture.origin);
    const devtools = await connectDevtools(fixture.origin, devtoolsTransport);
    cleanup.push(() => devtools.close());
    log(`Chrome DevTools MCP over stdio, pid=${devtoolsTransport.pid}`);

    const before = await collectA11yEvidence(playwright, url, options.signal);
    log(`Before: ${before.findings.length} accessibility finding(s)`);
    const diagnostics = await collectDiagnostics(devtools, url, options.signal);
    log(`DevTools: ${diagnostics.consoleErrors.length} console error(s), ${diagnostics.failedRequests.length} failed request(s)`);

    const patches = new PatchService(workDir, ['index.html']);
    const agent = await runQaAgent({
      model: options.model,
      clients: [playwright, devtools],
      patches,
      prompt: `Audit ${url} for accessibility defects (accessible names, roles, button semantics). The page source file is index.html. Propose and request one minimal fix if needed.`,
      ...(options.maxSteps ? { maxSteps: options.maxSteps } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    });
    log(`Agent stopped: ${agent.stopReason} after ${agent.steps} step(s); tools: ${agent.toolCalls.join(', ') || 'none'}`);

    let approval: QaWorkflowReport['approval'] = 'not-requested';
    let patchApplied = false;
    let patchError: string | null = null;
    const proposal = agent.pendingApproval;
    if (agent.stopReason === 'approval-required' && proposal) {
      const gate = new ApprovalGate(async (p, signal) => (approval = await options.approve(p, signal)));
      const grant = await gate.request(proposal, options.signal);
      if (grant) {
        try {
          await patches.apply(proposal, (p) => gate.consume(grant, p));
          patchApplied = true;
        } catch (error) {
          patchError = (error as Error).message;
        }
      }
      log(`Human decision: ${approval}; patch applied: ${patchApplied}${patchError ? ` (${patchError})` : ''}`);
    }

    const after = await collectA11yEvidence(playwright, url, options.signal);
    log(`After: ${after.findings.length} accessibility finding(s)`);
    const { pendingApproval: _omit, ...agentSummary } = agent;
    void _omit;
    return {
      origin: fixture.origin,
      model: options.modelLabel,
      mcpTransport: transport,
      before: { findings: before.findings, snapshot: before.snapshot },
      diagnostics,
      agent: {
        ...agentSummary,
        proposal: proposal ? { path: proposal.path, diff: proposal.diff, reason: proposal.reason, patchSha256: proposal.patchSha256 } : null,
      },
      approval,
      patchApplied,
      patchError,
      after: { findings: after.findings, snapshot: after.snapshot },
    };
  } finally {
    for (const close of cleanup.reverse()) await close().catch(() => {});
  }
}
