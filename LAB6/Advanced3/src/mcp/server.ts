import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { shaSchema } from '../schemas/evidence.ts';

export const SERVER_INFO = { name: 'mcp-pr-reviewer', version: '1.0.0' };
export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

/** Builds a new server for every HTTP request. Nothing is kept between requests. */
export function createServer(): McpServer {
  const server = new McpServer(SERVER_INFO);
  server.registerTool(
    'get_fixture_summary',
    {
      description: 'Read-only fixture that returns a fixed summary for one commit.',
      inputSchema: z.strictObject({ head_sha: shaSchema }),
      outputSchema: z.strictObject({ headSha: shaSchema, findings: z.int() }),
      annotations: READ_ONLY,
    },
    ({ head_sha }) => {
      const result = { headSha: head_sha, findings: 0 };
      return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
    },
  );
  return server;
}
