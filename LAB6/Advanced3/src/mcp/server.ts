import { McpServer } from '@modelcontextprotocol/server';
import type { ReadClient } from '../github/read-client.ts';
import { registerEvidenceTools } from './tools/evidence.ts';

export const SERVER_INFO = { name: 'mcp-pr-reviewer', version: '1.0.0' };

/** Builds a new server for every HTTP request. Nothing is kept between requests. */
export function createServer(github: ReadClient): McpServer {
  const server = new McpServer(SERVER_INFO);
  registerEvidenceTools(server, github);
  return server;
}
