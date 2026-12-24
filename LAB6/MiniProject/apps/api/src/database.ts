import mongoose from 'mongoose';

import { allModels } from './models.ts';

/** Resolves only when MongoDB is reachable and every index exists. */
export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  await Promise.all(allModels.map((model) => model.init()));
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
