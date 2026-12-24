import mongoose from 'mongoose';

import { Post } from '../models/Post.js';

/** Resolves only when MongoDB is reachable and the Post indexes exist. */
export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  await Post.init();
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
