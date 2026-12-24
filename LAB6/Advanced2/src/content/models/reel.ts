import { model, Schema } from 'mongoose';

import type { ReelPayload } from '../schemas.ts';
import { addBaseIndexes, baseFields, baseOptions } from './base.ts';
import type { ContentBase } from './base.ts';

const schema = new Schema<ContentBase & ReelPayload>(
  { ...baseFields, caption: { type: String, required: true }, videoUrl: { type: String, required: true } },
  { ...baseOptions, collection: 'reels' },
);
addBaseIndexes(schema);

export const Reel = model('Reel', schema);
