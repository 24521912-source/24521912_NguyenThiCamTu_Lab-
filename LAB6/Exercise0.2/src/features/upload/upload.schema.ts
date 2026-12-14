import { z } from 'zod';

export const MAX_CAPTION_LENGTH = 280;
export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_MEDIA_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

const acceptedTypes = new Set(ACCEPTED_MEDIA_TYPES);

/**
 * Upload contract (multipart/form-data): `caption` text field and `media` file field.
 * Shared by the browser form and the local mock API.
 */
export const PostUploadSchema = z.object({
  caption: z
    .string('Caption is required.')
    .trim()
    .min(1, 'Caption is required.')
    .max(MAX_CAPTION_LENGTH, `Caption must be at most ${MAX_CAPTION_LENGTH} characters.`),
  media: z
    .instanceof(File, { message: 'Choose an image to upload.' })
    .refine((file) => file.size > 0, 'Choose an image to upload.')
    .refine((file) => acceptedTypes.has(file.type), 'Use a PNG, JPEG, GIF or WebP image.')
    .refine((file) => file.size <= MAX_MEDIA_BYTES, 'Image must be 5 MB or smaller.'),
});

export type UploadField = keyof z.infer<typeof PostUploadSchema>;
export type UploadErrors = Partial<Record<UploadField, string>>;

/** Reads the upload fields from native FormData and returns the first error per field. */
export function validateUpload(formData: FormData) {
  const result = PostUploadSchema.safeParse({
    caption: formData.get('caption'),
    media: formData.get('media'),
  });

  if (result.success) return { success: true as const, data: result.data };

  const errors: UploadErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if ((field === 'caption' || field === 'media') && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return { success: false as const, errors };
}
