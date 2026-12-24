import { z } from 'zod';

export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_CAPTION_LENGTH = 500;

/** Pusher channel and event that carry a canonical saved post. */
export const POSTS_CHANNEL = 'posts';
export const POST_INSERTED_EVENT = 'inserted';

const httpsUrl = z.url({ protocol: /^https$/ }).max(2048);

const CaptionSchema = z
  .string()
  .trim()
  .min(1, 'Write a caption.')
  .max(MAX_CAPTION_LENGTH, `Keep the caption within ${MAX_CAPTION_LENGTH} characters.`);

/** Canonical post: the same shape in API responses, realtime events and the client state. */
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: CaptionSchema,
  mediaUrl: httpsUrl,
  createdAt: z.iso.datetime(),
});
export type Post = z.infer<typeof PostSchema>;

/** GET /api/v2/posts */
export const FeedResponseSchema = z.array(PostSchema);

/** POST /api/v2/posts. Strict: a client-supplied author or URL is rejected, not ignored. */
export const CreatePostRequestSchema = z.strictObject({
  caption: CaptionSchema,
  publicId: z.string().min(1).max(255),
});
export type CreatePostRequest = z.infer<typeof CreatePostRequestSchema>;
export const CreatePostResponseSchema = PostSchema;

/** Payload of the `inserted` event. */
export const PostInsertedEventSchema = PostSchema;

/** POST /api/v2/media/sign. Also validates the selected File in the browser. */
export const SignMediaRequestSchema = z.strictObject({
  mimeType: z.enum(ALLOWED_MIME_TYPES, 'Choose a JPEG, PNG or WebP image.'),
  size: z
    .number()
    .int()
    .positive('The selected file is empty.')
    .max(MAX_UPLOAD_BYTES, 'The image must be 5 MiB or smaller.'),
});
export type SignMediaRequest = z.infer<typeof SignMediaRequestSchema>;

/** `fields` holds exactly the form fields that must accompany the file, all public values. */
export const SignMediaResponseSchema = z.strictObject({
  uploadUrl: httpsUrl.refine((url) => new URL(url).host === 'api.cloudinary.com', 'Unexpected upload host'),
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
export type SignMediaResponse = z.infer<typeof SignMediaResponseSchema>;
