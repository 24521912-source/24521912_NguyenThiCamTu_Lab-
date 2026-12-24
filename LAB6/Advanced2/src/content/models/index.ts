import type { Model } from 'mongoose';

import type { ContentKind } from '../schemas.ts';
import type { ContentBase } from './base.ts';
import { Post } from './post.ts';
import { Reel } from './reel.ts';
import { StreakEntry } from './streakEntry.ts';

/** The collection of each kind has the same name as the kind. */
export const MODELS = { posts: Post, reels: Reel, streaks: StreakEntry } as unknown as Record<
  ContentKind,
  Model<ContentBase>
>;

/** Resolves only when every index really exists. Requests must not be accepted before that. */
export async function ensureContentIndexes(): Promise<void> {
  await Promise.all(Object.values(MODELS).map((model) => model.init()));
}
