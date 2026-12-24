import { createHash, randomUUID } from 'node:crypto';

import { MEDIA_RULES } from '@s3t/contracts';
import type { MediaKind, SignMediaResponse } from '@s3t/contracts';
import { v2 as cloudinary } from 'cloudinary';
import { z } from 'zod';

import { HttpError } from './errors.ts';

export interface StorageCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

const FOLDER = 's3t-pulse';
/** Cloudinary accepts a signed timestamp for one hour; the limit is fixed by the provider. */
const SIGNATURE_TTL_MS = 60 * 60 * 1000;

/** Properties measured by the storage provider, not claimed by the browser. */
export interface StoredAsset {
  url: string;
  format: string;
  bytes: number;
}

export interface MediaService {
  createUpload(uid: string, kind: MediaKind): SignMediaResponse;
  /** Resolves with null when nothing was uploaded under this ID. */
  findAsset(publicId: string, kind: MediaKind): Promise<StoredAsset | null>;
  removeAsset(publicId: string, kind: MediaKind): Promise<void>;
  /** Every accepted media URL starts with this prefix. */
  deliveryPrefix: string;
}

/** Hashed because a UID may contain characters that are not allowed in a public ID. */
function ownerFolder(uid: string, kind: MediaKind): string {
  return `${FOLDER}/${kind}/${createHash('sha256').update(uid).digest('hex').slice(0, 32)}/`;
}

/** True only for an ID this server could have generated for this user and media kind. */
export function isOwnedPublicId(publicId: string, uid: string, kind: MediaKind): boolean {
  const folder = ownerFolder(uid, kind);
  return publicId.startsWith(folder) && /^[0-9a-f-]{36}$/.test(publicId.slice(folder.length));
}

/**
 * Turns a client-supplied asset ID into a trusted CDN URL. It must belong to the user, exist
 * at the provider, and have been stored in an allowed format within the size limit.
 */
export async function resolveOwnedMedia(media: MediaService, publicId: string, uid: string, kind: MediaKind): Promise<string> {
  if (!isOwnedPublicId(publicId, uid, kind)) {
    throw new HttpError(400, 'The media reference does not belong to one of your uploads');
  }

  const asset = await media.findAsset(publicId, kind).catch((error: unknown) => {
    console.error('Media lookup failed:', error instanceof Error ? error.message : 'unknown error');
    throw new HttpError(502, 'The storage provider is temporarily unavailable');
  });
  if (!asset) throw new HttpError(400, 'The uploaded file was not found');

  const { formats, maxBytes } = MEDIA_RULES[kind];
  const isAllowed =
    (formats as readonly string[]).includes(asset.format) &&
    asset.bytes > 0 &&
    asset.bytes <= maxBytes &&
    asset.url.startsWith(media.deliveryPrefix);
  if (!isAllowed) throw new HttpError(400, `The uploaded file is not an allowed ${kind}`);

  return asset.url;
}

const AssetSchema = z.object({ secure_url: z.string(), format: z.string(), bytes: z.number() });
/** The SDK rejects with a plain object instead of an Error. */
const ProviderErrorSchema = z.object({ error: z.object({ http_code: z.number().optional(), message: z.string() }) });

export function createCloudinaryMediaService({ cloudName, apiKey, apiSecret }: StorageCredentials): MediaService {
  // The SDK keeps one process-wide configuration. Without hide_sensitive its errors carry "key:secret".
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true, hide_sensitive: true });
  const cloud = encodeURIComponent(cloudName);

  return {
    deliveryPrefix: `https://res.cloudinary.com/${cloud}/`,

    async findAsset(publicId, kind) {
      try {
        const asset = AssetSchema.parse(await cloudinary.api.resource(publicId, { resource_type: kind, timeout: 10_000 }));
        return { url: asset.secure_url, format: asset.format, bytes: asset.bytes };
      } catch (error: unknown) {
        const provider = ProviderErrorSchema.safeParse(error).data?.error;
        if (provider?.http_code === 404) return null;
        throw new Error(provider ? `${provider.http_code ?? 'network'} ${provider.message}` : 'unexpected response', {
          cause: provider ? undefined : error,
        });
      }
    },

    async removeAsset(publicId, kind) {
      await cloudinary.uploader.destroy(publicId, { resource_type: kind, invalidate: true });
    },

    createUpload(uid, kind) {
      const now = Date.now();
      // Every signed value is chosen here; changing any of them in the browser breaks the signature.
      const signed = {
        allowed_formats: MEDIA_RULES[kind].formats.join(','),
        // A signature cannot be replayed to replace media that is already posted.
        overwrite: 'false' as const,
        public_id: ownerFolder(uid, kind) + randomUUID(),
        timestamp: String(Math.floor(now / 1000)),
      };

      return {
        uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/${kind}/upload`,
        fields: { ...signed, api_key: apiKey, signature: cloudinary.utils.api_sign_request(signed, apiSecret) },
        expiresAt: new Date(now + SIGNATURE_TTL_MS).toISOString(),
      };
    },
  };
}
