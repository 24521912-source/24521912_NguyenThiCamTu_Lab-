import { Schema, model } from 'mongoose';
import type { InferSchemaType } from 'mongoose';

export const MAX_CAPTION_LENGTH = 500;

// Metadata only: the image itself lives in object storage and is referenced by its public URL.
const PostSchema = new Schema(
  {
    authorUid: { type: String, required: true },
    username: { type: String, required: true },
    caption: { type: String, required: true, trim: true, maxlength: MAX_CAPTION_LENGTH },
    mediaUrl: { type: String, required: true, unique: true },
  },
  { timestamps: true, strict: 'throw' },
);

PostSchema.index({ createdAt: -1 });
PostSchema.index({ authorUid: 1, createdAt: -1 });

export type PostRecord = InferSchemaType<typeof PostSchema>;

export const Post = model('Post', PostSchema);
