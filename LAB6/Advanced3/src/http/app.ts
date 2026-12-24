import http from 'node:http';
import { toNodeHandler, type NodeIncomingMessageLike } from '@modelcontextprotocol/node';
import { createMcpHandler, type McpServerFactory } from '@modelcontextprotocol/server';
import type { Config } from '../config.ts';
import { createGuard } from './security.ts';

export interface HttpLimits {
  bodyBytes: number;
  /** Time to receive the complete request. */
  receiveMs: number;
  /** Time to produce the complete response. */
  respondMs: number;
}

const DEFAULT_LIMITS: HttpLimits = { bodyBytes: 64 * 1024, receiveMs: 10_000, respondMs: 30_000 };

/** Answers with a JSON-RPC error that has no request ID, as MCP does for errors before parsing. */
function sendError(response: http.ServerResponse, status: number, message: string, headers: http.OutgoingHttpHeaders = {}): void {
  response
    .writeHead(status, { 'content-type': 'application/json', connection: 'close', ...headers })
    .end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }));
}

/** The only route is POST /mcp. The SDK checks the protocol version and the Mcp-Method and Mcp-Name headers. */
export function createApp(config: Config, createServer: McpServerFactory, limits: HttpLimits = DEFAULT_LIMITS): http.Server {
  const guard = createGuard(config);
  const onerror = (error: Error) => console.error(`[mcp] ${error.name}`);
  const handler = createMcpHandler(createServer, { legacy: 'stateless', responseMode: 'json', maxSubscriptions: 0, onerror });
  const handleMcp = toNodeHandler(handler, { onerror, maxRequestBodySize: limits.bodyBytes });

  return http.createServer(
    // Node closes a slow upload with 408 once receiveMs has passed. It looks for them at this interval.
    { requestTimeout: limits.receiveMs, headersTimeout: limits.receiveMs, connectionsCheckingInterval: limits.receiveMs / 4 },
    (request, response) => {
      const rejection = guard(request.headers);
      if (rejection) {
        return sendError(response, rejection.status, rejection.message, rejection.status === 401 ? { 'www-authenticate': 'Bearer' } : {});
      }
      if (request.url !== '/mcp') return sendError(response, 404, 'Not found.');
      if (request.method !== 'POST') return sendError(response, 405, 'Method not allowed.', { allow: 'POST' });

      const timer = setTimeout(() => {
        if (response.headersSent) response.destroy();
        else sendError(response, 504, 'The request took too long.');
      }, limits.respondMs);
      response.on('close', () => clearTimeout(timer));
      // The adapter's structural type omits `undefined`, which exactOptionalPropertyTypes treats as different.
      handleMcp(request as NodeIncomingMessageLike, response).catch(onerror);
    },
  );
}
