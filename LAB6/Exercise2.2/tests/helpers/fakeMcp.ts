import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { z } from 'zod';

/** Deterministic in-memory MCP server that mimics a few Playwright MCP tool names. Not a live integration. */
export async function fakePlaywrightServer(snapshotText = '- button [ref=e1]') {
  const server = new McpServer({ name: 'fake-playwright', version: '0.0.0' });
  const calls: Array<{ name: string; args: unknown }> = [];
  const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] });
  server.registerTool('browser_navigate', { inputSchema: { url: z.string() } }, async (args) => {
    calls.push({ name: 'browser_navigate', args });
    return text(`navigated to ${args.url}`);
  });
  server.registerTool('browser_snapshot', { inputSchema: { depth: z.number().optional() } }, async (args) => {
    calls.push({ name: 'browser_snapshot', args });
    return text(snapshotText);
  });
  server.registerTool('browser_console_messages', { inputSchema: { level: z.string() } }, async (args) => {
    calls.push({ name: 'browser_console_messages', args });
    await new Promise((ok) => setTimeout(ok, 5_000));
    return text('late');
  });
  server.registerTool('browser_network_requests', { inputSchema: { static: z.boolean() } }, async (args) => {
    calls.push({ name: 'browser_network_requests', args });
    return { content: [{ type: 'text' as const, text: 'boom' }], isError: true };
  });
  server.registerTool('browser_evaluate', { inputSchema: { function: z.string() } }, async (args) => {
    calls.push({ name: 'browser_evaluate', args });
    return text('evaluated');
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  let serverClosed = false;
  serverTransport.onclose = () => {
    serverClosed = true;
  };
  await server.connect(serverTransport);
  return { clientTransport, calls, isServerClosed: () => serverClosed };
}
