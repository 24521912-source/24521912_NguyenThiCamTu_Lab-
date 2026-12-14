import { readFile } from 'node:fs/promises';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import { LIMITS } from '../config/limits.ts';
import { DEVTOOLS_ALLOWLIST, PLAYWRIGHT_ALLOWLIST } from '../config/policy.ts';
import { truncate } from '../security/policy.ts';
import type { GuardedMcpClient } from '../mcp/client.ts';
import { patchEditSchema, type PatchProposal, type PatchService } from '../patch/patch.ts';

const POLICIES = { ...PLAYWRIGHT_ALLOWLIST, ...DEVTOOLS_ALLOWLIST };

/** Proposals created during one run, keyed by id. Only the host reads this to request approval. */
export type ProposalStore = Map<string, PatchProposal>;

/**
 * Builds the agent tool set: read-only MCP inspection tools (host-validated), a read-only
 * proposePatch tool, and applyPatch, which is gated by human approval and never writes by itself.
 */
export function createQaTools(clients: readonly GuardedMcpClient[], patches: PatchService, proposals: ProposalStore): ToolSet {
  const tools: ToolSet = {};
  for (const client of clients) {
    for (const name of client.allowed) {
      const policy = POLICIES[name];
      if (!policy) continue;
      const advertised = client.advertised.find((t) => t.name === name)?.description ?? '';
      tools[name] = tool({
        description: `[${client.name}, read-only] ${advertised.slice(0, 300)}`,
        inputSchema: policy.schema,
        execute: (input, { abortSignal }) => client.call(name, input, abortSignal),
      });
    }
  }
  tools.readFixtureFile = tool({
    description: 'Read an allowed fixture source file (read-only, size-limited).',
    inputSchema: z.strictObject({ path: z.string().min(1).max(200) }),
    execute: async ({ path }) => truncate(await readFile(await patches.resolveSafe(path), 'utf8'), LIMITS.maxToolOutputChars),
  });
  tools.proposePatch = tool({
    description:
      'Propose one exact text replacement in an allowed fixture file. Read-only: it only returns a diff and a proposalId.',
    inputSchema: patchEditSchema,
    execute: async (input) => {
      const proposal = await patches.propose(input);
      proposals.set(proposal.id, proposal);
      return { proposalId: proposal.id, diff: proposal.diff, patchSha256: proposal.patchSha256 };
    },
  });
  tools.applyPatch = tool({
    description: 'Request that a proposed patch be applied. A human must approve it outside the conversation.',
    inputSchema: z.strictObject({ proposalId: z.uuid() }),
    // Defense in depth: approved patches are written by the host approval flow, never from inside the loop.
    execute: async (): Promise<string> => {
      throw new Error('applyPatch can only be completed by the host after human approval');
    },
  });
  return tools;
}
