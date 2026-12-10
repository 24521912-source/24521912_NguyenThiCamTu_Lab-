
import { SWIPE_ACTIONS } from '../models/Swipe.js'

import {
  createSwipe,
  getSwipeHistory,
  undoLatestSwipe,
  SwipeError,
} from '../services/swipeService.js'

function isValidId(value) {
  return (
    typeof value === 'string' &&
    /^[A-Za-z0-9_-]{1,100}$/.test(value)
  )
}

export async function createSwipeController(req, res) {
  const {
    actionId,
    sessionId,
    profileId,
    action,
  } = req.body || {}

  if (
    !isValidId(actionId) ||
    !isValidId(sessionId) ||
    !isValidId(profileId)
  ) {
    throw new SwipeError(
      400,
      'Valid actionId, sessionId and profileId are required.'
    )
  }

  if (!SWIPE_ACTIONS.includes(action)) {
    throw new SwipeError(
      400,
      'Action must be LIKE, PASS or SUPER_LIKE.'
    )
  }

  const swipe = await createSwipe({
    actionId,
    sessionId,
    profileId,
    action,
  })

  return res.status(201).json(swipe)
}

export async function getHistoryController(req, res) {
  const { sessionId } = req.params

  if (!isValidId(sessionId)) {
    throw new SwipeError(400, 'Invalid session ID.')
  }

  const history = await getSwipeHistory(sessionId)

  return res.status(200).json(history)
}

export async function undoSwipeController(req, res) {
  const { sessionId, actionId } = req.params

  if (!isValidId(sessionId) || !isValidId(actionId)) {
    throw new SwipeError(
      400,
      'Invalid session ID or action ID.'
    )
  }

  const deleted = await undoLatestSwipe(
    sessionId,
    actionId
  )

  return res.status(200).json(deleted)
}
