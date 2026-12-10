
import { Router } from 'express'
import mongoose from 'mongoose'

import {
  createSwipeController,
  getHistoryController,
  undoSwipeController,
} from '../controllers/swipeController.js'

const router = Router()

function requireDatabase(_req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error: 'Database is unavailable.',
    })
  }

  next()
}

router.post(
  '/swipe',
  requireDatabase,
  createSwipeController
)

router.get(
  '/swipes/:sessionId',
  requireDatabase,
  getHistoryController
)

router.delete(
  '/swipes/:sessionId/latest/:actionId',
  requireDatabase,
  undoSwipeController
)

export default router
