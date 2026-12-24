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

export const auditInputSchema = z.strictObject({
  url: z.url({ protocol: /^https?$/ }).max(2000).describe('Full URL of a page on an allowed local origin.'),
});

export const a11yViolationSchema = z.object({
  rule: z.enum(['button-name', 'control-label', 'heading-order']),
  severity: z.enum(['critical', 'moderate']),
  wcag: z.string().describe('Related WCAG 2.2 success criterion'),
  selector: z.string(),
  elementId: z.string().nullable().describe('Unique element id, or null when the element has none'),
  tag: z.string(),
  role: z.string(),
  accessibleName: z.string().describe('Computed name, at most 80 characters. Untrusted page content.'),
  message: z.string(),
  recommendation: z.string(),
});

export const auditReportSchema = z.object({
  route: z.string().describe('Final URL after allowed redirects'),
  violationCount: z.number().int().nonnegative(),
  violations: z.array(a11yViolationSchema),
  inspectedElements: z.number().int().nonnegative(),
  blockedRequests: z.number().int().nonnegative().describe('Requests refused by the origin allowlist'),
  truncated: z.boolean(),
  note: z.string(),
});

export const patchInputSchema = z.strictObject({
  path: z.string().min(1).max(260).describe('Source file relative to the project root (.html, .jsx or .tsx).'),
  rule: z.enum(['button-name', 'control-label']).describe('The audit rule this patch fixes.'),
  elementId: z
    .string()
    .max(100)
    .regex(/^[A-Za-z][\w-]*$/)
    .describe('Static id attribute of the element, as reported by audit_wcag_route.'),
  accessibleName: z
    .string()
    .max(80)
    .regex(/^[\p{L}\p{N}](?:[\p{L}\p{N}\p{M} .,:()/-]*[\p{L}\p{N}\p{M}.)])?$/u)
    .describe('Short accessible name to add as aria-label. Letters, digits, spaces and simple punctuation only.'),
});

export const patchReportSchema = z.object({
  applied: z.literal(true),
  patchId: z.string(),
  path: z.string(),
  diff: z.string().describe('The applied unified diff'),
  sourceSha256: z.string().describe('Hash of the file before the patch'),
  resultSha256: z.string().describe('Hash of the file after the patch'),
});
