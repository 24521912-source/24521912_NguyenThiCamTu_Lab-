import { model, Schema } from 'mongoose';

import type { StreakPayload } from '../schemas.ts';
import { addBaseIndexes, baseFields, baseOptions } from './base.ts';
import type { ContentBase } from './base.ts';

const schema = new Schema<ContentBase & StreakPayload>(
  {
    ...baseFields,
    team: { type: String, required: true },
    losses: { type: Number, required: true, min: 0 },
    note: { type: String, required: true },
  },
  { ...baseOptions, collection: 'streaks' },
);
addBaseIndexes(schema);

export const StreakEntry = model('StreakEntry', schema);
