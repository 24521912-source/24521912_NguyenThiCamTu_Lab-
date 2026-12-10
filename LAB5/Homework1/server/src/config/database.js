
import mongoose from 'mongoose'

export async function connectDatabase() {
  if (!process.env.MONGODB_URI?.trim()) {
    const error = new Error('MONGODB_URI is required.')
    error.code = 'MISSING_MONGODB_URI'

    throw error
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  })

  console.log('MongoDB connected successfully.')
}

export async function disconnectDatabase() {
  await mongoose.disconnect()
}
