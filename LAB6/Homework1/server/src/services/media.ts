import { createHash, randomUUID } from 'node:crypto';

import type { SignMediaResponse } from '@lab6-hw1/contracts';

import { configureStorage } from '../config/storage.js';
import type { StorageCredentials } from '../config/storage.js';

const FOLDER = 'evidence-feed';
const ALLOWED_FORMATS = 'jpg,png,webp';
/** Cloudinary accepts a signed timestamp for one hour; the limit is fixed by the provider. */
const SIGNATURE_TTL_MS = 60 * 60 * 1000;

export interface MediaService {
  createUpload(uid: string): SignMediaResponse;
}

/** Hashed because a UID may contain characters that are not allowed in a public ID. */
function ownerFolder(uid: string): string {
  return `${FOLDER}/${createHash('sha256').update(uid).digest('hex').slice(0, 32)}/`;
}

/** True only for an ID this server could have generated for this user. */
export function isOwnedPublicId(publicId: string, uid: string): boolean {
  const folder = ownerFolder(uid);
  return publicId.startsWith(folder) && /^[0-9a-f-]{36}$/.test(publicId.slice(folder.length));
}

export function createCloudinaryMediaService(credentials: StorageCredentials): MediaService {
  const cloudinary = configureStorage(credentials);

  return {
    createUpload(uid) {
      const now = Date.now();
      // Every signed value is chosen here; changing any of them in the browser breaks the signature.
      const signed = {
        allowed_formats: ALLOWED_FORMATS,
        // A signature cannot be replayed to replace an image that is already posted.
        overwrite: 'false' as const,
        public_id: ownerFolder(uid) + randomUUID(),
        timestamp: String(Math.floor(now / 1000)),
      };

      return {
        uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(credentials.cloudName)}/image/upload`,
        fields: {
          ...signed,
          api_key: credentials.apiKey,
          signature: cloudinary.utils.api_sign_request(signed, credentials.apiSecret),
        },
        expiresAt: new Date(now + SIGNATURE_TTL_MS).toISOString(),
      };
    },
  };
}
