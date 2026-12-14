import { z } from 'zod';
import type { ToolAllowlist } from '../security/policy.ts';

const pageId = z.number().int().nonnegative();
const url = z.string().max(2048);

/** Read-only Playwright MCP tools. Everything else (clicks, typing, uploads, evaluate, run_code, files) is blocked. */
export const PLAYWRIGHT_ALLOWLIST: ToolAllowlist = {
  browser_navigate: { schema: z.strictObject({ url }), urlFields: ['url'] },
  browser_snapshot: { schema: z.strictObject({ depth: z.number().int().min(1).max(50).optional() }) },
  browser_console_messages: { schema: z.strictObject({ level: z.enum(['error', 'warning', 'info', 'debug']) }) },
  browser_network_requests: { schema: z.strictObject({ static: z.boolean() }) },
};

/** Read-only Chrome DevTools MCP diagnostics. No script evaluation, input, emulation or file paths. */
export const DEVTOOLS_ALLOWLIST: ToolAllowlist = {
  new_page: { schema: z.strictObject({ url }), urlFields: ['url'] },
  list_pages: { schema: z.strictObject({}) },
  list_console_messages: { schema: z.strictObject({ pageId }) },
  list_network_requests: { schema: z.strictObject({ pageId }) },
  performance_start_trace: {
    schema: z.strictObject({ pageId, reload: z.literal(true), autoStop: z.literal(true) }),
  },
  performance_analyze_insight: {
    schema: z.strictObject({ pageId, insightSetId: z.string().max(100), insightName: z.string().max(100) }),
  },
};
