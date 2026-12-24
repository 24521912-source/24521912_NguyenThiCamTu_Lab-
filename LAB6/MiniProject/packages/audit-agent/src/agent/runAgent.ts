import { setTimeout as delay } from 'node:timers/promises';
import type { LanguageModel, ModelMessage, ToolApprovalResponse } from 'ai';
import { ApprovalHost, type AskHuman } from '../host/approvalHost.ts';
import { connectServer } from '@s3t/mcp-audit-server/mcp/client';
import { auditReportSchema, patchInputSchema } from '@s3t/mcp-audit-server/mcp/contracts';
import { createGrantKey } from '@s3t/mcp-audit-server/security/approvalGrant';
import { createAgent } from './createAgent.ts';
import { callMcpTool, createMcpTools } from './mcpTools.ts';
import { StepBudget } from './stepBudget.ts';

/** A patch needs one step for the mandatory re-audit and one for the model's report. */
const STEPS_RESERVED_FOR_PATCH = 2;
const REAUDIT_ATTEMPTS = 3;

export type Outcome =
  | 'no-change'
  | 'approval-denied'
  | 'applied-verified'
  | 'applied-remaining-defects'
  | 'verification-failed'
  | 'step-limit'
  | 'incomplete';

export type Verification = { status: 'fixed' | 'still-present'; remainingViolations: number } | { status: 'failed'; reason: string };

export interface PatchRecord {
  path: string;
  diff: string;
  /** `refused` means that no human was asked, because the patch could not be previewed or verified. */
  decision: 'approved' | 'denied' | 'refused';
  reason?: string;
  applied: boolean;
  verification?: Verification;
}

export interface QaRunOptions {
  root: string;
  /** Page to audit. Its origin becomes the only allowed one. */
  url: string;
  /** Source file of that page, relative to the root. */
  source: string;
  model: LanguageModel;
  ask: AskHuman;
  /** Limit for each model segment. Time spent waiting for the human is not counted. */
  segmentTimeoutMs?: number;
  signal?: AbortSignal;
  onServerLog?: (text: string) => void;
}

export interface QaRunResult {
  outcome: Outcome;
  stopReason: 'completed' | 'step-limit' | 'timeout' | 'error';
  /** Model steps plus one per re-audit. Never more than 15. */
  stepsUsed: number;
  toolCalls: string[];
  patches: PatchRecord[];
  /** Final text of the model. It is a claim, not evidence. */
  modelReport: string;
  error?: string;
}

function outcomeOf(patches: PatchRecord[], stopReason: QaRunResult['stopReason']): Outcome {
  const checks = patches.filter((patch) => patch.applied).map((patch) => patch.verification);
  if (checks.length > 0) {
    const last = checks.at(-1);
    if (checks.some((check) => check?.status !== 'fixed') || last?.status !== 'fixed') return 'verification-failed';
    return last.remainingViolations === 0 ? 'applied-verified' : 'applied-remaining-defects';
  }
  if (stopReason === 'step-limit') return 'step-limit';
  if (stopReason !== 'completed') return 'incomplete';
  return patches.some((patch) => patch.decision === 'denied') ? 'approval-denied' : 'no-change';
}

/** Runs one complete, bounded QA session against a dedicated MCP server process. */
export async function runQaAgent(options: QaRunOptions): Promise<QaRunResult> {
  const grantKey = createGrantKey();
  const client = await connectServer({
    root: options.root,
    allowedOrigins: [new URL(options.url).origin],
    grantKey,
    ...(options.onServerLog ? { onStderr: options.onServerLog } : {}),
  });
  const budget = new StepBudget();
  const patches: PatchRecord[] = [];
  const byCall = new Map<string, PatchRecord>();
  const toolCalls: string[] = [];
  let shown: { path: string; diff: string } | null = null;
  let activePatch: Promise<unknown> = Promise.resolve();

  const host = new ApprovalHost({
    client,
    root: options.root,
    grantKey,
    ask: (patch) => {
      shown = patch;
      return options.ask(patch);
    },
  });

  /** Audits the live page again. It retries briefly because a dev server may need time to serve the new source. */
  async function verify(input: unknown): Promise<Verification> {
    const { elementId, rule } = patchInputSchema.parse(input);
    budget.take();
    try {
      for (let attempt = 1; ; attempt += 1) {
        const report = auditReportSchema.parse(await callMcpTool(client, 'audit_wcag_route', { url: options.url }));
        const present = report.violations.some((v) => v.elementId === elementId && v.rule === rule);
        if (!present || attempt === REAUDIT_ATTEMPTS) {
          return { status: present ? 'still-present' : 'fixed', remainingViolations: report.violationCount };
        }
        await delay(500);
      }
    } catch (error) {
      return { status: 'failed', reason: error instanceof Error ? error.message : 'The re-audit failed.' };
    }
  }

  function executeApproved(toolCallId: string, input: unknown): Promise<unknown> {
    const run = (async () => {
      const report = (await host.execute(toolCallId, input)) as Record<string, unknown>;
      const record = byCall.get(toolCallId)!;
      record.applied = true;
      record.verification = await verify(input);
      return { ...report, verification: record.verification };
    })();
    activePatch = run.catch(() => {});
    return run;
  }

  async function review(toolCallId: string, input: unknown, isFirst: boolean): Promise<{ approved: boolean; reason?: string }> {
    shown = null;
    const answer = isFirst ? await host.review(toolCallId, input) : { approved: false, reason: 'Request one patch at a time.' };
    const { path = '', diff = '' } = (shown as { path: string; diff: string } | null) ?? {};
    const record: PatchRecord = { path, diff, decision: answer.approved ? 'approved' : shown ? 'denied' : 'refused', applied: false };
    if (answer.reason) record.reason = answer.reason;
    patches.push(record);
    byCall.set(toolCallId, record);
    return answer;
  }

  const messages: ModelMessage[] = [
    { role: 'user', content: `Check this project for exposed secrets and audit ${options.url} for accessibility. The source file of that page is ${options.source}.` },
  ];
  let stopReason: QaRunResult['stopReason'] = 'completed';
  let modelReport = '';
  let failure: string | undefined;
  let timeout: AbortSignal | undefined;

  try {
    const agent = createAgent(options.model, await createMcpTools(client, executeApproved), budget);
    for (;;) {
      timeout = AbortSignal.timeout(options.segmentTimeoutMs ?? 180_000);
      const abortSignal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
      const result = await agent.generate({ messages, abortSignal });
      toolCalls.push(...result.steps.flatMap((step) => step.toolCalls.map((call) => call.toolName)));
      modelReport = result.text;

      const requests = result.content.filter((part) => part.type === 'tool-approval-request');
      if (requests.length === 0) {
        if (result.finishReason === 'tool-calls') stopReason = 'step-limit';
        break;
      }
      if (budget.remaining < STEPS_RESERVED_FOR_PATCH) {
        patches.push({ path: '', diff: '', decision: 'refused', reason: 'Too few steps are left to verify a patch.', applied: false });
        stopReason = 'step-limit';
        break;
      }
      const responses: ToolApprovalResponse[] = [];
      for (const [index, request] of requests.entries()) {
        const answer = await review(request.toolCall.toolCallId, request.toolCall.input, index === 0);
        responses.push({ type: 'tool-approval-response', approvalId: request.approvalId, ...answer });
      }
      messages.push(...result.responseMessages, { role: 'tool', content: responses });
    }
  } catch (error) {
    stopReason = timeout?.aborted ? 'timeout' : 'error';
    failure = error instanceof Error ? error.message : 'Unknown error.';
  } finally {
    // An approved write that already started must be reported even if the model segment was aborted.
    await activePatch;
    await client.close();
  }
  return {
    outcome: outcomeOf(patches, stopReason),
    stopReason,
    stepsUsed: budget.used,
    toolCalls,
    patches,
    modelReport,
    ...(failure ? { error: failure } : {}),
  };
}
