import { model, Schema } from 'mongoose';
import type { InferSchemaType, Types } from 'mongoose';

import { MAX_CONTENT_LENGTH } from '../../shared/post.schema.ts';

const postSchema = new Schema(
  {
    ownerUid: { type: String, required: true },
    clientRequestId: { type: String, required: true },
    authorName: { type: String, required: true },
    content: { type: String, required: true, maxlength: MAX_CONTENT_LENGTH },
    revision: { type: Number, required: true, default: 1 },
  },
  { timestamps: true, strict: 'throw' },
);

// The duplicate guarantee: one record per logical request of one user.
postSchema.index({ ownerUid: 1, clientRequestId: 1 }, { unique: true });
postSchema.index({ ownerUid: 1, createdAt: -1 });

export type PostRecord = InferSchemaType<typeof postSchema> & { _id: Types.ObjectId };

export const Post = model('Post', postSchema);
