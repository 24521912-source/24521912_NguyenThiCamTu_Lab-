
import { useCallback, useState } from 'react'

import {
  appendSwipe,
  calculateScore,
  getRemainingProfiles,
  undoLastSwipe as removeLatestAction,
} from './swipeState.js'

export function useSwipeState(
  profiles,
  sessionId = 'local-demo'
) {
  const [history, setHistory] = useState([])

  const remainingProfiles = getRemainingProfiles(
    profiles,
    history
  )

  const currentProfile = remainingProfiles[0] ?? null

  const currentProfileId = currentProfile?.profileId

  const score = calculateScore(history)

  const canUndo = history.length > 0

  const isExhausted = remainingProfiles.length === 0

  const swipe = useCallback(
    (direction) => {
      if (!currentProfileId) {
        return
      }

      const actionId = crypto.randomUUID()

      setHistory((previousHistory) =>
        appendSwipe(profiles, previousHistory, {
          direction,
          actionId,
          sessionId,
          expectedProfileId: currentProfileId,
        })
      )
    },
    [profiles, sessionId, currentProfileId]
  )

  const undoLastSwipe = useCallback(() => {
    setHistory((previousHistory) =>
      removeLatestAction(previousHistory)
    )
  }, [])

  return {
    history,
    score,
    currentProfile,
    remainingProfiles,
    remainingCount: remainingProfiles.length,
    canUndo,
    isExhausted,
    swipe,
    undoLastSwipe,
  }
}
