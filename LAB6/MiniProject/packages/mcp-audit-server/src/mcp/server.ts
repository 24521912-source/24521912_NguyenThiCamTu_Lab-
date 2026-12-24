import { McpServer } from '@modelcontextprotocol/server';
import { GRANT_META_KEY } from '../security/approvalGrant.ts';
import type { GrantStore } from '../security/grantStore.ts';
import { auditWcagRoute } from '../tools/auditWcagRoute.ts';
import { proposeA11yPatch } from '../tools/proposeA11yPatch.ts';
import { scanEnvSecrets } from '../tools/scanEnvSecrets.ts';
import {
  auditInputSchema,
  auditReportSchema,
  MUTATING,
  patchInputSchema,
  patchReportSchema,
  READ_ONLY,
  scanInputSchema,
  secretReportSchema,
  SERVER_INFO,
} from './contracts.ts';
import { toolResult } from './results.ts';

export interface ServerContext {
  /** Canonical project root. Every file access stays inside it. */
  root: string;
  /** Exact loopback origins the audit browser may contact. */
  allowedOrigins: ReadonlySet<string>;
  /** Verifier for host-issued approvals, or null when patching is disabled. */
  grants: GrantStore | null;
}

/** Builds the MCP server for one connection. */
export function createServer(context: ServerContext): McpServer {
  const server = new McpServer(SERVER_INFO);

  server.registerTool(
    'scan_env_secrets',
    {
      title: 'Scan for exposed secrets',
      description:
        'Read-only AST and pattern scan of project files for hardcoded credentials, exposed tokens and .env files that Git tracks or does not ignore. Values are always redacted.',
      inputSchema: scanInputSchema,
      outputSchema: secretReportSchema,
      annotations: READ_ONLY,
    },
    ({ path }) => toolResult('scan_env_secrets', () => scanEnvSecrets(context.root, path)),
  );

  server.registerTool(
    'audit_wcag_route',
    {
      title: 'Audit route accessibility',
      description:
        'Read-only audit of one local page in a headless browser. Uses the accessibility tree to find unnamed buttons, unlabeled form controls and broken heading order.',
      inputSchema: auditInputSchema,
      outputSchema: auditReportSchema,
      annotations: READ_ONLY,
    },
    ({ url }) => toolResult('audit_wcag_route', () => auditWcagRoute(url, context.allowedOrigins)),
  );

  server.registerTool(
    'propose_a11y_patch',
    {
      title: 'Apply an approved accessibility patch',
      description:
        'MUTATING. Adds an aria-label to one unnamed button or form control in a source file. A human must review the exact unified diff first; without that approval the call is refused and nothing changes.',
      inputSchema: patchInputSchema,
      outputSchema: patchReportSchema,
      annotations: MUTATING,
    },
    (request, extra) =>
      toolResult('propose_a11y_patch', () => proposeA11yPatch(context.root, context.grants, request, extra.mcpReq._meta?.[GRANT_META_KEY])),
  );

  return server;
}
