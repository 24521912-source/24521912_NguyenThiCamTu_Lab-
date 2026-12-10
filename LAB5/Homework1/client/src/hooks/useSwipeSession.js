import { useCallback, useEffect, useState } from 'react'

import {
  getProfiles,
  getSwipeHistory,
} from '../api/swipeApi.js'

import {
  calculateScore,
  getRemainingProfiles,
} from '../features/swipe/swipeState.js'

export const SESSION_STORAGE_KEY = 'swipe-deck-session-id'

function getOrCreateSessionId() {
  const existingId = localStorage.getItem(
    SESSION_STORAGE_KEY
  )

  if (
    existingId &&
    /^[A-Za-z0-9_-]{1,100}$/.test(existingId)
  ) {
    return existingId
  }

  const sessionId = crypto.randomUUID()

  localStorage.setItem(
    SESSION_STORAGE_KEY,
    sessionId
  )

  return sessionId
}

function createLoadingState() {
  return {
    status: 'loading',
    profiles: [],
    history: [],
    sessionId: null,
    error: null,
  }
}

export function useSwipeSession() {
  const [state, setState] = useState(createLoadingState)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function loadSession() {
      try {
        const sessionId = getOrCreateSessionId()

        const [profiles, history] = await Promise.all([
          getProfiles(signal),
          getSwipeHistory(sessionId, signal),
        ])

        if (signal.aborted) {
          return
        }

        setState({
          status: 'ready',
          profiles,
          history,
          sessionId,
          error: null,
        })
      } catch (error) {
        if (signal.aborted) {
          return
        }

        controller.abort()

        setState({
          ...createLoadingState(),
          status: 'error',
          error: error.message || 'Failed to load session.',
        })
      }
    }

    Promise.resolve().then(() => {
      if (!signal.aborted) {
        return loadSession()
      }
    })

    return () => {
      controller.abort()
    }
  }, [revision])

  const reload = useCallback(() => {
    setState(createLoadingState())
    setRevision((previous) => previous + 1)
  }, [])

  const remainingProfiles = getRemainingProfiles(
    state.profiles,
    state.history
  )

  return {
    ...state,
    score: calculateScore(state.history),
    currentProfile: remainingProfiles[0] ?? null,
    remainingProfiles,
    remainingCount: remainingProfiles.length,
    canUndo: state.history.length > 0,
    isExhausted: remainingProfiles.length === 0,
    reload,
  }
}