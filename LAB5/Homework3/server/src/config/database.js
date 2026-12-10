import mongoose from 'mongoose';

export async function connectDatabase(
  uri = process.env.MONGODB_URI,
) {
  if (typeof uri !== 'string' || !uri.trim()) {
    throw new Error('MONGODB_URI is required.');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
  });

  console.log('MongoDB connected successfully.');

  return mongoose.connection;
}

export async function closeDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();

  console.log('MongoDB connection closed.');
}