import * as z from 'zod';

/** Identity announced by the MCP server. */
export const SERVER_INFO = { name: 'webdev-qa-server', version: '1.0.0' } as const;

/** Protocol revision required by the assignment. The client pins it, so a downgrade fails loudly. */
export const PROTOCOL_VERSION = '2026-07-28';

export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

/** For the approval-gated tool: it edits files, and an approved call cannot be repeated. */
export const MUTATING = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false } as const;

export const scanInputSchema = z.strictObject({
  path: z.string().min(1).max(260).default('.').describe('File or folder to scan, relative to the project root.'),
});

export const secretFindingSchema = z.object({
  path: z.string().describe('POSIX path relative to the project root'),
  line: z.number().int().positive(),
  category: z.enum(['hardcoded-credential', 'exposed-token', 'env-file-exposure', 'obsolete-url']),
  rule: z.string(),
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  evidence: z.string().describe('Redacted: contains a name and a length, never the value'),
  explanation: z.string(),
});

export const secretReportSchema = z.object({
  scannedPath: z.string(),
  scannedFiles: z.number().int().nonnegative(),
  findingCount: z.number().int().nonnegative().describe('Total findings, including any beyond the returned list'),
  findings: z.array(secretFindingSchema),
  skippedSymlinks: z.number().int().nonnegative(),
  skippedOversized: z.number().int().nonnegative(),
  truncated: z.boolean(),
  note: z.string(),
});
