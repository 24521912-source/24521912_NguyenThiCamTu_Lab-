import { Schema, model } from 'mongoose';
import type { InferSchemaType } from 'mongoose';

export const MAX_CAPTION_LENGTH = 500;
export const MAX_MEDIA_URL_LENGTH = 2048;

// Metadata only: the image itself lives in object storage and is referenced by its public URL.
const PostSchema = new Schema(
  {
    authorUid: { type: String, required: true, trim: true, minlength: 1, maxlength: 128 },
    username: { type: String, required: true, trim: true, maxlength: 256 },
    caption: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_CAPTION_LENGTH },
    // Unique: one uploaded object can back at most one post (duplicate submits return 409).
    mediaUrl: { type: String, required: true, unique: true, maxlength: MAX_MEDIA_URL_LENGTH },
  },
  // 'throw' rejects unknown fields instead of silently dropping them.
  { timestamps: true, strict: 'throw' },
);

// Global feed: find().sort({ createdAt: -1 }).limit(n) walks this index in order.
PostSchema.index({ createdAt: -1 });
// Author feed: find({ authorUid }).sort({ createdAt: -1 }) uses equality prefix + sorted suffix.
PostSchema.index({ authorUid: 1, createdAt: -1 });

export type PostRecord = InferSchemaType<typeof PostSchema>;

export const Post = model('Post', PostSchema);
