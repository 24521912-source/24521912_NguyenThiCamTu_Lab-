#!/usr/bin/env node
// MCP server entry point. stdout belongs to the protocol; every diagnostic goes to stderr.
import path from 'node:path';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer, type ServerContext } from './mcp/server.ts';
import { parseAllowedOrigins } from './security/allowedOrigins.ts';
import { GrantStore } from './security/grantStore.ts';
import { resolveRoot, ToolFailure } from './security/projectRoot.ts';

let context: ServerContext;
try {
  const grantKey = process.env.QA_GRANT_KEY;
  // Child processes (Git and the browser) must not inherit the approval key.
  delete process.env.QA_GRANT_KEY;
  const configured = process.env.QA_PROJECT_ROOT;
  if (!configured) throw new ToolFailure('QA_PROJECT_ROOT is not set.');
  context = {
    root: await resolveRoot(configured),
    allowedOrigins: parseAllowedOrigins(process.env.QA_ALLOWED_ORIGINS ?? ''),
    grants: grantKey ? new GrantStore(grantKey) : null,
  };
} catch (error) {
  console.error(`[FATAL] ${error instanceof ToolFailure ? error.message : 'Invalid server configuration.'}`);
  process.exit(1);
}

const handle = serveStdio(() => createServer(context), {
  onerror: (error) => console.error(`[ERROR] transport: ${error.message}`),
});
console.error(`[INFO] s3t-audit-server ready on stdio (root: ${path.basename(context.root)})`);

const shutdown = (): void => void handle.close().finally(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
// The client closes stdin to end the session. Exiting also stops a browser that is still shutting down.
process.stdin.on('end', shutdown);
