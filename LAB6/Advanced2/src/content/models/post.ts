import { model, Schema } from 'mongoose';

import type { PostPayload } from '../schemas.ts';
import { addBaseIndexes, baseFields, baseOptions } from './base.ts';
import type { ContentBase } from './base.ts';

const schema = new Schema<ContentBase & PostPayload>(
  { ...baseFields, text: { type: String, required: true } },
  { ...baseOptions, collection: 'posts' },
);
addBaseIndexes(schema);

export const Post = model('Post', schema);
