import type { z } from 'zod';

/** Host-side rule for one MCP tool: a strict argument schema plus the fields that carry URLs. */
export interface ToolPolicy {
  schema: z.ZodType<Record<string, unknown>>;
  urlFields?: readonly string[];
}

export type ToolAllowlist = Readonly<Record<string, ToolPolicy>>;

export class PolicyViolation extends Error {
  override name = 'PolicyViolation';
}

/** Accepts only http(s) URLs whose exact origin is approved. Returns the normalized URL. */
export function assertApprovedUrl(raw: unknown, approvedOrigins: readonly string[]): string {
  if (typeof raw !== 'string') throw new PolicyViolation('URL must be a string');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new PolicyViolation(`Invalid URL: ${raw.slice(0, 200)}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new PolicyViolation(`Blocked URL scheme: ${url.protocol}`);
  }
  if (url.username || url.password || !approvedOrigins.includes(url.origin)) {
    throw new PolicyViolation(`Origin is not approved: ${url.origin}`);
  }
  return url.href;
}

/** Validates a model-proposed tool call against the allowlist. Throws on any violation. */
export function checkToolCall(
  allowlist: ToolAllowlist,
  approvedOrigins: readonly string[],
  name: string,
  args: unknown,
): Record<string, unknown> {
  const policy = Object.hasOwn(allowlist, name) ? allowlist[name] : undefined;
  if (!policy) throw new PolicyViolation(`Tool is not allowlisted: ${name}`);
  const parsed = policy.schema.safeParse(args ?? {});
  if (!parsed.success) {
    throw new PolicyViolation(`Invalid arguments for ${name}: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
  }
  const checked = { ...parsed.data };
  for (const field of policy.urlFields ?? []) {
    checked[field] = assertApprovedUrl(checked[field], approvedOrigins);
  }
  return checked;
}

/** Caps text size so a tool cannot flood the model context. */
export function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}\n[truncated ${text.length - max} chars]`;
}
