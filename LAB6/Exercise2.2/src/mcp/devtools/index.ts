import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import {
  parseConsoleErrors,
  parseFailedRequests,
  parseSelectedPageId,
  parseTraceMetrics,
  unavailableMetrics,
  type FailedRequest,
  type TraceMetrics,
} from '../../audit/diagnostics.ts';
import { DEVTOOLS_ALLOWLIST } from '../../config/policy.ts';
import { GuardedMcpClient } from '../client.ts';
import { devtoolsStdio } from '../servers.ts';

export function connectDevtools(origin: string, transport: Transport = devtoolsStdio(origin)): Promise<GuardedMcpClient> {
  return GuardedMcpClient.connect({ name: 'devtools', transport, allowlist: DEVTOOLS_ALLOWLIST, approvedOrigins: [origin] });
}

export interface Diagnostics {
  url: string;
  pageId: number;
  consoleErrors: string[];
  failedRequests: FailedRequest[];
  corsIssues: string[];
  metrics: TraceMetrics;
  unavailableMetrics: string[];
}

/** Opens an approved URL and collects console, network and trace evidence through read-only tools. */
export async function collectDiagnostics(client: GuardedMcpClient, url: string, signal?: AbortSignal): Promise<Diagnostics> {
  const pageId = parseSelectedPageId(await client.call('new_page', { url }, signal));
  if (pageId === null) throw new Error('chrome-devtools-mcp did not report a selected page');
  const consoleText = await client.call('list_console_messages', { pageId }, signal);
  const networkText = await client.call('list_network_requests', { pageId }, signal);
  const traceText = await client.call('performance_start_trace', { pageId, reload: true, autoStop: true }, signal);
  const consoleErrors = parseConsoleErrors(consoleText);
  const metrics = parseTraceMetrics(traceText);
  return {
    url,
    pageId,
    consoleErrors,
    failedRequests: parseFailedRequests(networkText),
    corsIssues: consoleErrors.filter((line) => /CORS|Access-Control-Allow-Origin/i.test(line)),
    metrics,
    unavailableMetrics: unavailableMetrics(metrics),
  };
}
