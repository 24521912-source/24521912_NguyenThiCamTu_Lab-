#!/usr/bin/env node
import path from 'node:path';
import { StdioServerTransport, serveStdio } from '@modelcontextprotocol/server/stdio';
import { AuditError, resolveRoot } from './fsGuard.ts';
import { createAuditServer } from './server.ts';

// stdout belongs to the JSON-RPC transport. Every diagnostic below goes to stderr (console.error).
const configuredRoot = process.env.MCP_AUDIT_ROOT ?? path.resolve(import.meta.dirname, '../fixtures/sample-app');

let rootReal: string;
try {
  rootReal = await resolveRoot(configuredRoot);
} catch (error) {
  console.error(`[FATAL] ${error instanceof AuditError ? error.message : 'Cannot open audit root.'} Set MCP_AUDIT_ROOT.`);
  process.exit(1);
}

// One explicit StdioServerTransport, connected once. serveStdio serves both 2025-era
// (initialize) and 2026-07-28 (server/discover) clients from the same factory.
const handle = serveStdio(() => createAuditServer(rootReal), {
  transport: new StdioServerTransport(),
  onerror: (error) => console.error(`[ERROR] transport: ${error.message}`),
});
console.error(`[INFO] mcp-audit-server listening on stdio (audit root: ${path.basename(rootReal)})`);

const shutdown = (): void => {
  void handle.close().finally(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
