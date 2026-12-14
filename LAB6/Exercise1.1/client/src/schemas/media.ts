import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const MediaFileSchema = z.object({
  type: z.enum(ALLOWED_MIME_TYPES, { error: 'Only JPEG, PNG or WebP images are allowed.' }),
  size: z
    .number()
    .positive({ error: 'The selected file is empty.' })
    .max(MAX_UPLOAD_BYTES, { error: 'The file exceeds the 5 MiB limit.' }),
});

/** Client-side guard (first tier); the server re-validates the same rules before signing. */
export function validateMediaFile(file: File): string | null {
  const result = MediaFileSchema.safeParse({ type: file.type, size: file.size });
  return result.success ? null : (result.error.issues[0]?.message ?? 'Invalid file.');
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** HTTPS everywhere; plain HTTP only for a loopback development storage server. */
export const secureUrl = z.url({ protocol: /^https?$/ }).refine(
  (value) => {
    const url = new URL(value);
    return url.protocol === 'https:' || LOOPBACK_HOSTS.has(url.hostname);
  },
  { error: 'URL must use HTTPS' },
);

export const SignResponseSchema = z.object({
  uploadUrl: secureUrl,
  publicUrl: secureUrl,
});
