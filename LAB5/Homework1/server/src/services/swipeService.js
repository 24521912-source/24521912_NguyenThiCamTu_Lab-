
import Profile from '../models/Profile.js'
import Swipe from '../models/Swipe.js'

const sessionQueues = new Map()

export class SwipeError extends Error {
  constructor(status, message) {
    super(message)

    this.name = 'SwipeError'
    this.status = status
  }
}

async function withSessionLock(sessionId, operation) {
  const previous =
    sessionQueues.get(sessionId) || Promise.resolve()

  const current = previous
    .catch(() => {})
    .then(operation)

  sessionQueues.set(sessionId, current)

  try {
    return await current
  } finally {
    if (sessionQueues.get(sessionId) === current) {
      sessionQueues.delete(sessionId)
    }
  }
}

function toAction(swipe) {
  return {
    actionId: swipe.actionId,
    sessionId: swipe.sessionId,
    profileId: swipe.profileId,
    action: swipe.action,
    sequence: swipe.sequence,
  }
}

export async function createSwipe(payload) {
  const {
    actionId,
    sessionId,
    profileId,
    action,
  } = payload

  return withSessionLock(sessionId, async () => {
    const profileExists = await Profile.exists({
      profileId,
    })

    if (!profileExists) {
      throw new SwipeError(404, 'Profile not found.')
    }

    const duplicateAction = await Swipe.exists({
      actionId,
    })

    if (duplicateAction) {
      throw new SwipeError(409, 'Action already exists.')
    }

    const duplicateProfile = await Swipe.exists({
      sessionId,
      profileId,
    })

    if (duplicateProfile) {
      throw new SwipeError(
        409,
        'This profile has already been swiped.'
      )
    }

    const latest = await Swipe.findOne({
      sessionId,
    })
      .sort({ sequence: -1 })
      .lean()

    const sequence = (latest?.sequence || 0) + 1

    const swipe = await Swipe.create({
      actionId,
      sessionId,
      profileId,
      action,
      sequence,
    })

    return toAction(swipe)
  })
}

export async function getSwipeHistory(sessionId) {
  return withSessionLock(sessionId, async () => {
    const history = await Swipe.find({
      sessionId,
    })
      .sort({ sequence: 1 })
      .lean()

    return history.map(toAction)
  })
}

export async function undoLatestSwipe(
  sessionId,
  expectedActionId
) {
  return withSessionLock(sessionId, async () => {
    const latest = await Swipe.findOne({
      sessionId,
    })
      .sort({ sequence: -1 })
      .lean()

    if (!latest) {
      throw new SwipeError(404, 'Swipe history is empty.')
    }

    if (latest.actionId !== expectedActionId) {
      throw new SwipeError(
        409,
        'Only the latest swipe can be undone.'
      )
    }

    const deleted = await Swipe.findOneAndDelete({
      _id: latest._id,
      sessionId,
      actionId: expectedActionId,
    }).lean()

    if (!deleted) {
      throw new SwipeError(
        409,
        'Swipe history has changed.'
      )
    }

    return toAction(deleted)
  })
}
