#!/usr/bin/env node
import { StdioServerTransport, serveStdio } from '@modelcontextprotocol/server/stdio';
import { createWcagRouteServer } from './outputContract.ts';

// stdout carries only JSON-RPC frames. Diagnostics are written to stderr; a stray
// console.log here would corrupt the stream and break the client's parser.
const handle = serveStdio(() => createWcagRouteServer(), {
  transport: new StdioServerTransport(),
  onerror: (error) => process.stderr.write(`[ERROR] transport: ${error.message}\n`),
});
process.stderr.write('[INFO] wcag-route-contract-fixture listening on stdio\n');

const shutdown = (): void => {
  void handle.close().finally(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
