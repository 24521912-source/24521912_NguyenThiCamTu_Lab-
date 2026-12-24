import http from 'node:http';
import { toNodeHandler, type NodeIncomingMessageLike } from '@modelcontextprotocol/node';
import { createMcpHandler, type McpServerFactory } from '@modelcontextprotocol/server';

/** Answers with a JSON-RPC error that has no request ID, as MCP does for errors before parsing. */
export function sendError(response: http.ServerResponse, status: number, message: string, headers: http.OutgoingHttpHeaders = {}): void {
  response
    .writeHead(status, { 'content-type': 'application/json', ...headers })
    .end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }));
}

/** The only route is POST /mcp. The SDK checks the protocol version and the Mcp-Method and Mcp-Name headers. */
export function createApp(createServer: McpServerFactory): http.Server {
  const onerror = (error: Error) => console.error(`[mcp] ${error.name}`);
  const handler = createMcpHandler(createServer, { legacy: 'stateless', responseMode: 'json', maxSubscriptions: 0, onerror });
  const handleMcp = toNodeHandler(handler, { onerror });

  return http.createServer((request, response) => {
    if (request.url !== '/mcp') return sendError(response, 404, 'Not found.');
    if (request.method !== 'POST') return sendError(response, 405, 'Method not allowed.', { allow: 'POST' });
    // The adapter's structural type omits `undefined`, which exactOptionalPropertyTypes treats as different.
    void handleMcp(request as NodeIncomingMessageLike, response);
  });
}
