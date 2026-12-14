import { randomUUID } from 'node:crypto';

import type { AllowedMimeType } from '../schemas/media.js';

export const EXTENSIONS: Record<AllowedMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const KEY_PATTERN = /^media\/([^/]+)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/;

/**
 * Keys are scoped to the verified uid and use a random UUID, so they are
 * unguessable and never derived from client-supplied file names.
 */
export function buildObjectKey(uid: string, mimeType: AllowedMimeType, prefix: 'media' | 'avatars' = 'media'): string {
  return `${prefix}/${encodeURIComponent(uid)}/${randomUUID()}.${EXTENSIONS[mimeType]}`;
}

/**
 * Returns the object key when mediaUrl is exactly a CDN URL that the signing
 * endpoint could have issued to this uid; null for anything else (external hosts,
 * other users' prefixes, query strings, path tricks).
 */
export function ownedKeyFromPublicUrl(mediaUrl: string, uid: string, cdnBaseUrl: string): string | null {
  const prefix = `${cdnBaseUrl}/`;
  if (!mediaUrl.startsWith(prefix)) return null;

  const key = mediaUrl.slice(prefix.length);
  const owner = KEY_PATTERN.exec(key)?.[1];

  return owner === encodeURIComponent(uid) ? key : null;
}
