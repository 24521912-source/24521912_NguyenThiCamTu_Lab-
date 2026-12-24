import { McpServer } from '@modelcontextprotocol/server';
import { scanEnvSecrets } from '../tools/scanEnvSecrets.ts';
import { READ_ONLY, scanInputSchema, secretReportSchema, SERVER_INFO } from './contracts.ts';
import { toolResult } from './results.ts';

export interface ServerContext {
  /** Canonical project root. Every file access stays inside it. */
  root: string;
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

  return server;
}
