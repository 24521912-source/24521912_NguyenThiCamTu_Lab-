#!/usr/bin/env node
// MCP server entry point. stdout belongs to the protocol; every diagnostic goes to stderr.
import path from 'node:path';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './mcp/server.ts';
import { resolveRoot, ToolFailure } from './security/projectRoot.ts';

let root: string;
try {
  const configured = process.env.QA_PROJECT_ROOT;
  if (!configured) throw new ToolFailure('QA_PROJECT_ROOT is not set.');
  root = await resolveRoot(configured);
} catch (error) {
  console.error(`[FATAL] ${error instanceof ToolFailure ? error.message : 'Invalid server configuration.'}`);
  process.exit(1);
}

const handle = serveStdio(() => createServer({ root }), {
  onerror: (error) => console.error(`[ERROR] transport: ${error.message}`),
});
console.error(`[INFO] webdev-qa-server ready on stdio (root: ${path.basename(root)})`);

const shutdown = (): void => void handle.close().finally(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
