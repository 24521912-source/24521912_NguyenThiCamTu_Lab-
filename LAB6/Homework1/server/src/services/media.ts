import { createHash, randomUUID } from 'node:crypto';

import { MAX_UPLOAD_BYTES } from '@lab6-hw1/contracts';
import type { SignMediaResponse } from '@lab6-hw1/contracts';
import { z } from 'zod';

import { configureStorage } from '../config/storage.js';
import type { StorageCredentials } from '../config/storage.js';
import { HttpError } from '../middleware/errors.js';

const FOLDER = 'evidence-feed';
const ALLOWED_FORMATS = 'jpg,png,webp';
/** Cloudinary accepts a signed timestamp for one hour; the limit is fixed by the provider. */
const SIGNATURE_TTL_MS = 60 * 60 * 1000;

/** Properties measured by the storage provider, not claimed by the browser. */
export interface StoredAsset {
  url: string;
  format: string;
  bytes: number;
}

export interface MediaService {
  createUpload(uid: string): SignMediaResponse;
  /** Resolves with null when nothing was uploaded under this ID. */
  findAsset(publicId: string): Promise<StoredAsset | null>;
  /** Every accepted media URL starts with this prefix. */
  deliveryPrefix: string;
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

/**
 * Turns a client-supplied asset ID into a trusted CDN URL. It must belong to the user, exist
 * at the provider, and have been stored as an allowed image within the size limit.
 */
export async function resolveOwnedImage(media: MediaService, publicId: string, uid: string): Promise<string> {
  if (!isOwnedPublicId(publicId, uid)) {
    throw new HttpError(400, 'The media reference does not belong to one of your uploads');
  }

  const asset = await media.findAsset(publicId).catch((error: unknown) => {
    console.error('Media lookup failed:', error instanceof Error ? error.message : 'unknown error');
    throw new HttpError(502, 'The storage provider is temporarily unavailable');
  });

  if (!asset) throw new HttpError(400, 'The uploaded image was not found');

  const isAllowed =
    ALLOWED_FORMATS.split(',').includes(asset.format) &&
    asset.bytes > 0 &&
    asset.bytes <= MAX_UPLOAD_BYTES &&
    asset.url.startsWith(media.deliveryPrefix);
  if (!isAllowed) throw new HttpError(400, 'The uploaded file is not an allowed image of 5 MiB or less');

  return asset.url;
}

const AssetSchema = z.object({ secure_url: z.string(), format: z.string(), bytes: z.number() });
/** The SDK rejects with a plain object instead of an Error. */
const ProviderErrorSchema = z.object({ error: z.object({ http_code: z.number().optional(), message: z.string() }) });

export function createCloudinaryMediaService(credentials: StorageCredentials): MediaService {
  const cloudinary = configureStorage(credentials);

  return {
    deliveryPrefix: `https://res.cloudinary.com/${encodeURIComponent(credentials.cloudName)}/image/upload/`,

    async findAsset(publicId) {
      try {
        const asset = AssetSchema.parse(await cloudinary.api.resource(publicId, { timeout: 10_000 }));
        return { url: asset.secure_url, format: asset.format, bytes: asset.bytes };
      } catch (error: unknown) {
        const provider = ProviderErrorSchema.safeParse(error).data?.error;
        if (provider?.http_code === 404) return null;
        throw new Error(provider ? `${provider.http_code ?? 'network'} ${provider.message}` : 'unexpected response', {
          cause: provider ? undefined : error,
        });
      }
    },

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
