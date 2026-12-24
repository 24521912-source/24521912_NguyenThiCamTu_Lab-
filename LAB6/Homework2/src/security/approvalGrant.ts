import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import * as z from 'zod';
import { ToolFailure } from './projectRoot.ts';

/** Request `_meta` key that carries a grant. It is not a tool argument, so the model never sees or fills it. */
export const GRANT_META_KEY = 'webdev-qa/approval-grant';
export const GRANT_TTL_MS = 60_000;

/** What the human reviewed. */
export interface ApprovedPatch {
  path: string;
  diffSha256: string;
  sourceSha256: string;
}

const payloadSchema = z.strictObject({
  session: z.string(),
  path: z.string(),
  diffSha256: z.string(),
  sourceSha256: z.string(),
  nonce: z.string(),
  expiresAt: z.number().int(),
});
export type GrantPayload = z.infer<typeof payloadSchema>;

/** A fresh key per server process is shared only between the approval host and that process. */
export const createGrantKey = (): string => randomBytes(32).toString('hex');

const sessionOf = (key: string): string => createHash('sha256').update(`session:${key}`).digest('hex').slice(0, 16);
const sign = (key: string, body: string): Buffer => createHmac('sha256', Buffer.from(key, 'hex')).update(body).digest();

/** Host side. Call this only after a human approved exactly this patch. */
export function issueGrant(key: string, patch: ApprovedPatch, now = Date.now()): string {
  const payload: GrantPayload = {
    session: sessionOf(key),
    path: patch.path,
    diffSha256: patch.diffSha256,
    sourceSha256: patch.sourceSha256,
    nonce: randomBytes(16).toString('hex'),
    expiresAt: now + GRANT_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(key, body).toString('base64url')}`;
}

/** Server side. Checks signature, session and expiry. Single use is enforced by GrantStore. */
export function verifyGrant(key: string, token: unknown, now = Date.now()): GrantPayload {
  if (typeof token !== 'string' || token === '') throw new ToolFailure('Human approval is required. Nothing was changed.');
  const [body = '', signature = ''] = token.split('.');
  const expected = sign(key, body);
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new ToolFailure('The approval is not valid. Nothing was changed.');
  const payload = payloadSchema.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
  if (payload.session !== sessionOf(key)) throw new ToolFailure('The approval belongs to another session. Nothing was changed.');
  if (payload.expiresAt <= now) throw new ToolFailure('The approval has expired. Nothing was changed.');
  return payload;
}
