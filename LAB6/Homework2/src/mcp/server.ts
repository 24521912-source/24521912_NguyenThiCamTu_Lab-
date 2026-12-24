import { McpServer } from '@modelcontextprotocol/server';
import { auditWcagRoute } from '../tools/auditWcagRoute.ts';
import { scanEnvSecrets } from '../tools/scanEnvSecrets.ts';
import { auditInputSchema, auditReportSchema, READ_ONLY, scanInputSchema, secretReportSchema, SERVER_INFO } from './contracts.ts';
import { toolResult } from './results.ts';

export interface ServerContext {
  /** Canonical project root. Every file access stays inside it. */
  root: string;
  /** Exact loopback origins the audit browser may contact. */
  allowedOrigins: ReadonlySet<string>;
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

  return server;
}
