import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import type { AllowedMimeType } from '../schemas/media.js';

export const UPLOAD_URL_TTL_SECONDS = 120;

export interface UploadTarget {
  key: string;
  mimeType: AllowedMimeType;
  size: number;
}

export interface StoredObjectInfo {
  contentType: string | undefined;
  size: number | undefined;
}

export interface MediaStorage {
  createUploadUrl(target: UploadTarget): Promise<string>;
  /** Metadata of a stored object, or null when it does not exist (the upload never completed). */
  getObjectInfo(key: string): Promise<StoredObjectInfo | null>;
}

export interface R2Settings {
  /** S3 API endpoint, e.g. https://<account>.r2.cloudflarestorage.com */
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

export function createR2Storage(settings: R2Settings): MediaStorage {
  const client = new S3Client({
    region: 'auto',
    endpoint: settings.endpoint,
    // Path-style URLs stay valid for bucket names containing dots (wildcard TLS certificates).
    forcePathStyle: true,
    credentials: {
      accessKeyId: settings.accessKeyId,
      secretAccessKey: settings.secretAccessKey,
    },
    // Without this the SDK presigns a CRC32 of the empty body, which the real PUT cannot match.
    requestChecksumCalculation: 'WHEN_REQUIRED',
  });

  return {
    createUploadUrl({ key, mimeType, size }) {
      const command = new PutObjectCommand({
        Bucket: settings.bucket,
        Key: key,
        ContentType: mimeType,
        ContentLength: size,
      });

      // content-type is not signed by default; signing it binds the upload to the validated MIME type.
      return getSignedUrl(client, command, {
        expiresIn: UPLOAD_URL_TTL_SECONDS,
        signableHeaders: new Set(['content-type', 'content-length']),
      });
    },

    async getObjectInfo(key) {
      try {
        const head = await client.send(new HeadObjectCommand({ Bucket: settings.bucket, Key: key }));
        return { contentType: head.ContentType, size: head.ContentLength };
      } catch (error: unknown) {
        const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
        if (status === 404) return null;
        throw error;
      }
    },
  };
}
