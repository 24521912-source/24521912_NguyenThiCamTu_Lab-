import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

/*
 * LOCAL CONTRACT FIXTURE (Challenge C). The audit data below is synthetic: no browser,
 * page or file system is inspected. The fixture exists to exercise the MCP output contract
 * (outputSchema + structuredContent + recoverable isError) with the real v2 SDK.
 */

export const auditRouteInputSchema = z.object({
  route: z.string().min(1).max(200).describe('Application route to audit, for example "/feed".'),
});

export const wcagFindingSchema = z.object({
  selector: z.string(),
  rule: z.enum(['non-semantic-click', 'button-name']),
  message: z.string(),
});

export const wcagRouteReportSchema = z.object({
  route: z.string(),
  passed: z.boolean(),
  findings: z.array(wcagFindingSchema),
});

export type WcagFinding = z.infer<typeof wcagFindingSchema>;
export type WcagRouteReport = z.infer<typeof wcagRouteReportSchema>;

const ROUTE_FINDINGS: Readonly<Record<string, readonly WcagFinding[]>> = {
  '/feed': [
    { selector: 'div.like-toggle', rule: 'non-semantic-click', message: 'Clickable <div> should be a <button>.' },
    { selector: 'button.share', rule: 'button-name', message: 'Icon-only button has no accessible name.' },
  ],
  '/profile': [],
};

export class UnknownRouteError extends Error {}

export function auditWcagRoute(route: string): WcagRouteReport {
  const findings = Object.hasOwn(ROUTE_FINDINGS, route) ? ROUTE_FINDINGS[route] : undefined;
  if (!findings) {
    throw new UnknownRouteError(`Unknown route "${route}". Known routes: ${Object.keys(ROUTE_FINDINGS).join(', ')}.`);
  }
  return { route, passed: findings.length === 0, findings: [...findings] };
}

/** stdout is reserved for JSON-RPC frames, so every diagnostic goes to stderr. */
function logDiagnostic(message: string): void {
  process.stderr.write(`[INFO] ${message}\n`);
}

const TOOL_CONFIG = {
  title: 'Audit WCAG route',
  description: 'Returns synthetic WCAG button findings for a fixture route (local contract fixture, not a real audit).',
  inputSchema: auditRouteInputSchema,
  outputSchema: wcagRouteReportSchema,
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
} as const;

/** Fixed tool: declares outputSchema and returns matching structuredContent; expected failures stay recoverable. */
export function createWcagRouteServer(): McpServer {
  const server = new McpServer({ name: 'wcag-route-contract-fixture', version: '1.0.0' });

  server.registerTool('audit_wcag_route', TOOL_CONFIG, async ({ route }) => {
    try {
      const report = auditWcagRoute(route);
      logDiagnostic(`audit_wcag_route ${route}: ${report.findings.length} findings`);
      return { content: [{ type: 'text', text: JSON.stringify(report) }], structuredContent: report };
    } catch (error) {
      if (!(error instanceof UnknownRouteError)) throw error;
      return { isError: true, content: [{ type: 'text', text: `audit_wcag_route failed: ${error.message}` }] };
    }
  });

  return server;
}

/**
 * PLANTED INTERVIEW DEFECT (Challenge C fixture), kept only to reproduce the contract mismatch.
 * It declares an outputSchema but returns the report as text only, so clients that read
 * structuredContent get nothing to parse.
 */
export function createMismatchedWcagRouteServer(): McpServer {
  const server = new McpServer({ name: 'wcag-route-mismatch-fixture', version: '1.0.0' });
  // The cast mirrors how the defect slips past review: the SDK types would otherwise reject it.
  server.registerTool('audit_wcag_route', TOOL_CONFIG, async ({ route }) => {
    const report = auditWcagRoute(route);
    return { content: [{ type: 'text', text: JSON.stringify(report) }] } as never;
  });
  return server;
}
