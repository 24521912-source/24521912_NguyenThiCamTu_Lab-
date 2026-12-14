import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { checkEnvLeaks, envLeakReportSchema } from './envLeaks.ts';
import { AuditError, DEFAULT_LIMITS, type WalkLimits } from './fsGuard.ts';
import { auditWcagButtons, wcagReportSchema } from './wcagButtons.ts';

const auditInputSchema = z.object({
  path: z
    .string()
    .min(1)
    .max(260)
    .default('.')
    .describe('Folder or file to audit, relative to the configured audit root. Absolute paths and ".." are rejected.'),
  maxFiles: z
    .number()
    .int()
    .min(1)
    .max(DEFAULT_LIMITS.maxFiles)
    .optional()
    .describe(`Maximum number of files to inspect (default and cap: ${DEFAULT_LIMITS.maxFiles}).`),
});

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

function limitsFor(maxFiles: number | undefined): WalkLimits {
  return { ...DEFAULT_LIMITS, maxFiles: maxFiles ?? DEFAULT_LIMITS.maxFiles };
}

/** Expected failures become recoverable `isError` results so the host LLM can self-correct. */
function toolError(tool: string, error: unknown): { isError: true; content: [{ type: 'text'; text: string }] } {
  const expected = error instanceof AuditError;
  console.error(`[WARN] ${tool} failed: ${expected ? error.message : 'unexpected error'}`);
  const text = expected ? `${tool} failed: ${error.message}` : `${tool} failed: unexpected server error while reading files.`;
  return { isError: true, content: [{ type: 'text', text }] };
}

/** Builds the audit server for one connection. `rootReal` must be a canonical directory. */
export function createAuditServer(rootReal: string): McpServer {
  const server = new McpServer({ name: 'mcp-audit-server', version: '1.0.0' });

  server.registerTool(
    'check_env_leaks',
    {
      title: 'Check environment leaks',
      description:
        'Read-only scan of local source files for hardcoded secrets (AWS, Stripe, Google keys, private keys, ' +
        'credential assignments), obsolete Heroku URLs and .env files that are not gitignored. ' +
        'Returns only file locations and rule IDs; secret values and .env contents are never read back or returned.',
      inputSchema: auditInputSchema,
      outputSchema: envLeakReportSchema,
      annotations: READ_ONLY,
    },
    async ({ path, maxFiles }) => {
      try {
        const report = await checkEnvLeaks(rootReal, path, limitsFor(maxFiles));
        console.error(`[INFO] check_env_leaks: ${report.scannedFiles} files, ${report.findings.length} findings`);
        return { content: [{ type: 'text', text: JSON.stringify(report, null, 2) }], structuredContent: report };
      } catch (error) {
        return toolError('check_env_leaks', error);
      }
    },
  );

  server.registerTool(
    'audit_wcag_buttons',
    {
      title: 'Audit WCAG buttons',
      description:
        'Read-only static scan of .jsx/.tsx/.js components for clickable non-semantic elements (onClick on ' +
        '<div>, <span>, ... instead of <button>) and buttons without an accessible name. ' +
        'This is a heuristic, not a complete WCAG audit.',
      inputSchema: auditInputSchema,
      outputSchema: wcagReportSchema,
      annotations: READ_ONLY,
    },
    async ({ path, maxFiles }) => {
      try {
        const report = await auditWcagButtons(rootReal, path, limitsFor(maxFiles));
        console.error(`[INFO] audit_wcag_buttons: ${report.scannedFiles} files, ${report.findings.length} findings`);
        return { content: [{ type: 'text', text: JSON.stringify(report, null, 2) }], structuredContent: report };
      } catch (error) {
        return toolError('audit_wcag_buttons', error);
      }
    },
  );

  return server;
}
