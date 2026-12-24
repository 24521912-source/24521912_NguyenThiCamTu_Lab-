import { McpServer } from '@modelcontextprotocol/server';
import { SERVER_INFO } from './contracts.ts';

/** Builds the MCP server for one connection. */
export function createServer(): McpServer {
  return new McpServer(SERVER_INFO);
}
