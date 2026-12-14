import { randomUUID } from 'node:crypto';

import type { AllowedMimeType } from '../schemas/media.js';

const EXTENSIONS: Record<AllowedMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Keys are scoped to the verified uid and use a random UUID, so they are
 * unguessable and never derived from client-supplied file names.
 */
export function buildObjectKey(uid: string, mimeType: AllowedMimeType): string {
  return `media/${encodeURIComponent(uid)}/${randomUUID()}.${EXTENSIONS[mimeType]}`;
}
