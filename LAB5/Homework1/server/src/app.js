import mongoose from 'mongoose'
import Profile from './models/Profile.js'
import express from 'express'
import cors from 'cors'
import swipeRoutes from './routes/swipes.js'
import { SwipeError } from './services/swipeService.js'
const app = express()

const clientOrigin =
  process.env.CLIENT_ORIGIN || 'http://localhost:5173'

app.disable('x-powered-by')

app.use(
  cors({
    origin: clientOrigin,
  })
)

app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'swipe-deck-api',
  })
})

app.get('/api/profiles', async (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error: 'Database is unavailable.',
    })
  }

  try {
    const profiles = await Profile.find()
      .sort({ displayOrder: 1, profileId: 1 })
      .select('-_id -createdAt -updatedAt')
      .lean()

    return res.status(200).json(profiles)
  } catch {
    return res.status(500).json({
      error: 'Failed to retrieve profiles.',
    })
  }
})

app.use('/api', swipeRoutes)

app.use((error, _req, res, next) => {
  if (res.headersSent) {
    return next(error)
  }

  if (error instanceof SwipeError) {
    return res.status(error.status).json({
      error: error.message,
    })
  }

  if (error.code === 11000) {
    return res.status(409).json({
      error: 'Duplicate swipe action.',
    })
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON request body.',
    })
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Request body is too large.',
    })
  }

  console.error(
    'Unexpected API error:',
    error.name
  )

  return res.status(500).json({
    error: 'An unexpected server error occurred.',
  })
})

export default app
