import type { Client } from '@modelcontextprotocol/client';
import { callMcpTool, MUTATING_TOOL } from '../agent/mcpTools.ts';
import { preparePatch } from '@s3t/mcp-audit-server/a11y/patchPreview';
import type { PatchCandidate } from '@s3t/mcp-audit-server/a11y/patchTypes';
import { patchInputSchema } from '@s3t/mcp-audit-server/mcp/contracts';
import { GRANT_META_KEY, issueGrant } from '@s3t/mcp-audit-server/security/approvalGrant';
import { ToolFailure } from '@s3t/mcp-audit-server/security/projectRoot';

/** Asks the human operator. Only `true` approves. */
export type AskHuman = (patch: PatchCandidate) => Promise<boolean>;

export interface Review {
  approved: boolean;
  /** Set for refusals. The model sees this text. */
  reason?: string;
}

export interface ApprovalHostOptions {
  client: Client;
  root: string;
  /** The key shared with the server process. It never leaves this object except as signatures. */
  grantKey: string;
  ask: AskHuman;
}

/** Trusted side of the approval boundary: previews a patch, asks the human and holds the resulting grant. */
export class ApprovalHost {
  readonly #options: ApprovalHostOptions;
  readonly #grants = new Map<string, string>();

  constructor(options: ApprovalHostOptions) {
    this.#options = options;
  }

  /** Reviews one requested tool call. A grant is issued only after an explicit approval of this exact diff. */
  async review(toolCallId: string, input: unknown): Promise<Review> {
    let patch: PatchCandidate;
    try {
      const request = patchInputSchema.safeParse(input);
      if (!request.success) throw new ToolFailure('The patch request is not valid.');
      patch = await preparePatch(this.#options.root, request.data);
    } catch (error) {
      return { approved: false, reason: error instanceof ToolFailure ? error.message : 'The patch could not be previewed.' };
    }
    const approved = await this.#options.ask(patch).catch(() => false);
    if (approved !== true) return { approved: false, reason: 'The human reviewer denied this patch.' };
    this.#grants.set(toolCallId, issueGrant(this.#options.grantKey, patch));
    return { approved: true };
  }

  /** Sends an approved call to the server with its grant. Without a grant the server refuses the call. */
  async execute(toolCallId: string, input: unknown): Promise<unknown> {
    const grant = this.#grants.get(toolCallId);
    this.#grants.delete(toolCallId);
    return callMcpTool(this.#options.client, MUTATING_TOOL, input, grant ? { [GRANT_META_KEY]: grant } : undefined);
  }
}
