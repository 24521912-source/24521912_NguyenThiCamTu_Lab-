import { MAX_CAPTION_LENGTH } from '@lab6-hw1/contracts';
import { model, Schema } from 'mongoose';
import type { InferSchemaType } from 'mongoose';

// Metadata only: the image stays with the storage provider and is referenced by its CDN URL.
const postSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true, trim: true },
    caption: { type: String, required: true, trim: true, maxlength: MAX_CAPTION_LENGTH },
    // Unique: one uploaded asset can back only one post.
    mediaUrl: { type: String, required: true, unique: true },
  },
  { timestamps: true, strict: 'throw' },
);

postSchema.index({ createdAt: -1 });

export type PostRecord = InferSchemaType<typeof postSchema> & { _id: unknown };

export const Post = model('Post', postSchema);
