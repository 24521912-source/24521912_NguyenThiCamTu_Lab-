import mongoose from 'mongoose';

mongoose.connection.on('error', (error: Error) => console.error('MongoDB error:', error.message));
mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected.'));

/** Opens the one shared connection. Rejects if no replica set answers within ten seconds. */
export async function connectMongo(uri: string, dbName?: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000, dbName });
}

export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
}
