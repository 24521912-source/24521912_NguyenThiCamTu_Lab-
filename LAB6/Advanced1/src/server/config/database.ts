import mongoose from 'mongoose';

import { Post } from '../models/Post.ts';

/** Resolves only when MongoDB is reachable and the unique index really exists. */
export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  await Post.init();
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
