
export const DIRECTION_ACTIONS = Object.freeze({
  left: 'PASS',
  right: 'LIKE',
  up: 'SUPER_LIKE',
})

export function getActionForDirection(direction) {
  if (!Object.hasOwn(DIRECTION_ACTIONS, direction)) {
    return null
  }

  return DIRECTION_ACTIONS[direction]
}

export function calculateScore(history) {
  return history.reduce((score, entry) => {
    return score + (entry.action === 'LIKE' ? 10 : -5)
  }, 0)
}

export function getRemainingProfiles(profiles, history) {
  const swipedProfileIds = new Set(
    history.map((entry) => entry.profileId)
  )

  return profiles.filter(
    (profile) => !swipedProfileIds.has(profile.profileId)
  )
}

export function getCurrentProfile(profiles, history) {
  return getRemainingProfiles(profiles, history)[0] ?? null
}

export function appendSwipe(
  profiles,
  history,
  {
    direction,
    actionId,
    sessionId,
    expectedProfileId,
  }
) {
  const action = getActionForDirection(direction)

  if (!action) {
    return history
  }

  if (
    typeof actionId !== 'string' ||
    !actionId.trim() ||
    typeof sessionId !== 'string' ||
    !sessionId.trim()
  ) {
    return history
  }

  if (
    history.some((entry) => entry.actionId === actionId)
  ) {
    return history
  }

  const currentProfile = getCurrentProfile(
    profiles,
    history
  )

  if (!currentProfile) {
    return history
  }

  if (currentProfile.profileId !== expectedProfileId) {
    return history
  }

  const latestAction = history.at(-1)

  const sequence = (latestAction?.sequence ?? 0) + 1

  const newAction = {
    actionId,
    sessionId,
    profileId: currentProfile.profileId,
    action,
    sequence,
  }

  return [...history, newAction]
}

export function undoLastSwipe(history) {
  if (history.length === 0) {
    return history
  }

  return history.slice(0, -1)
}
