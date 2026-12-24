import { z } from 'zod';

export const MEDIA_RULES = {
  image: { mimeTypes: ['image/jpeg', 'image/png', 'image/webp'], formats: ['jpg', 'png', 'webp'], maxBytes: 5 * 1024 * 1024 },
  video: { mimeTypes: ['video/mp4', 'video/webm'], formats: ['mp4', 'webm'], maxBytes: 30 * 1024 * 1024 },
} as const;
export type MediaKind = keyof typeof MEDIA_RULES;

const sizeUpTo = (maxBytes: number) =>
  z
    .int()
    .positive('The selected file is empty.')
    .max(maxBytes, `The file must be ${maxBytes / 1024 / 1024} MiB or smaller.`);

/** POST /api/v2/media/sign. Also validates the selected File in the browser. */
export const signMediaRequestSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('image'),
    mimeType: z.enum(MEDIA_RULES.image.mimeTypes, 'Choose a JPEG, PNG or WebP image.'),
    size: sizeUpTo(MEDIA_RULES.image.maxBytes),
  }),
  z.strictObject({
    kind: z.literal('video'),
    mimeType: z.enum(MEDIA_RULES.video.mimeTypes, 'Choose an MP4 or WebM video.'),
    size: sizeUpTo(MEDIA_RULES.video.maxBytes),
  }),
]);
export type SignMediaRequest = z.infer<typeof signMediaRequestSchema>;

/** `fields` holds exactly the form fields that must accompany the file, all public values. */
export const signMediaResponseSchema = z.strictObject({
  uploadUrl: z.url({ protocol: /^https$/, hostname: /^api\.cloudinary\.com$/ }),
  fields: z.strictObject({
    api_key: z.string().min(1),
    timestamp: z.string().regex(/^\d+$/),
    signature: z.string().min(1),
    public_id: z.string().min(1).max(255),
    allowed_formats: z.string().min(1),
    overwrite: z.literal('false'),
  }),
  expiresAt: z.iso.datetime(),
});
export type SignMediaResponse = z.infer<typeof signMediaResponseSchema>;
