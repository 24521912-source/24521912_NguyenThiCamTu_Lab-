import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import type { Config } from '../config.ts';

export interface Rejection {
  status: 401 | 403;
  message: string;
}

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Checks Host, Origin and the bearer token, in that order, before the body is read.
 * The SDK's originValidation() lets a request without an Origin pass. This contract does not.
 */
export function createGuard(config: Config): (headers: IncomingHttpHeaders) => Rejection | null {
  const hosts = new Set(config.MCP_ALLOWED_HOSTS);
  const origins = new Set(config.MCP_ALLOWED_ORIGINS);
  const expected = digest(`Bearer ${config.MCP_AUTH_TOKEN}`);

  return (headers) => {
    if (!hosts.has(headers.host?.toLowerCase() ?? '')) return { status: 403, message: 'Host is not allowed.' };
    if (!origins.has(headers.origin ?? '')) return { status: 403, message: 'Origin is missing or not allowed.' };
    if (!timingSafeEqual(digest(headers.authorization ?? ''), expected)) return { status: 401, message: 'Authentication failed.' };
    return null;
  };
}
