import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  getProfiles,
  getSwipeHistory,
  createSwipe,
  undoSwipe,
} from '../api/swipeApi.js'

import {
  appendSwipe,
  calculateScore,
  getRemainingProfiles,
  undoLastSwipe as removeLatestAction,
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
    mutationError: null,
    isMutating: false,
    needsReload: false,
  }
}

function matchesAction(actual, expected) {
  return (
    actual?.actionId === expected.actionId &&
    actual?.sessionId === expected.sessionId &&
    actual?.profileId === expected.profileId &&
    actual?.action === expected.action &&
    actual?.sequence === expected.sequence
  )
}

export function useSwipeSession() {
  const [state, setState] = useState(createLoadingState)
  const [revision, setRevision] = useState(0)

  const stateRef = useRef(null)
  const lifecycleRef = useRef(null)

  const updateState = useCallback((nextState) => {
    stateRef.current = nextState
    setState(nextState)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    lifecycleRef.current = controller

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

        updateState({
          ...createLoadingState(),
          status: 'ready',
          profiles,
          history,
          sessionId,
        })
      } catch (error) {
        if (signal.aborted) {
          return
        }

        controller.abort()

        updateState({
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
  }, [revision, updateState])

  const reload = useCallback(() => {
    if (stateRef.current?.isMutating) {
      return
    }

    lifecycleRef.current?.abort()

    updateState(createLoadingState())
    setRevision((previous) => previous + 1)
  }, [updateState])

  const mutate = useCallback(
    async (type, direction, expectedId) => {
      const snapshot = stateRef.current
      const lifecycle = lifecycleRef.current

      if (
        !snapshot ||
        !lifecycle ||
        lifecycle.signal.aborted ||
        snapshot.status !== 'ready' ||
        snapshot.isMutating ||
        snapshot.needsReload
      ) {
        return
      }

      let expectedAction

      if (type === 'swipe') {
        const nextHistory = appendSwipe(
          snapshot.profiles,
          snapshot.history,
          {
            direction,
            actionId: crypto.randomUUID(),
            sessionId: snapshot.sessionId,
            expectedProfileId: expectedId,
          }
        )

        if (nextHistory === snapshot.history) {
          return
        }

        expectedAction = nextHistory.at(-1)
      } else {
        expectedAction = snapshot.history.at(-1)

        if (
          !expectedAction ||
          expectedAction.actionId !== expectedId
        ) {
          return
        }
      }

      updateState({
        ...snapshot,
        isMutating: true,
        mutationError: null,
      })

      try {
        let confirmedAction

        if (type === 'swipe') {
          confirmedAction = await createSwipe({
            actionId: expectedAction.actionId,
            sessionId: expectedAction.sessionId,
            profileId: expectedAction.profileId,
            action: expectedAction.action,
          })
        } else {
          confirmedAction = await undoSwipe(
            snapshot.sessionId,
            expectedAction.actionId
          )
        }

        if (lifecycle.signal.aborted) {
          return
        }

        if (!matchesAction(
          confirmedAction,
          expectedAction
        )) {
          throw new Error('Unexpected mutation response.')
        }

        const history =
          type === 'swipe'
            ? [...snapshot.history, confirmedAction]
            : removeLatestAction(snapshot.history)

        updateState({
          ...snapshot,
          history,
          isMutating: false,
          mutationError: null,
          needsReload: false,
        })
      } catch (error) {
        if (lifecycle.signal.aborted) {
          return
        }

        updateState({
          ...snapshot,
          isMutating: false,
          mutationError:
            error.message || 'Failed to save your action.',
          needsReload: true,
        })
      }
    },
    [updateState]
  )

  const remainingProfiles = getRemainingProfiles(
    state.profiles,
    state.history
  )

  const currentProfile = remainingProfiles[0] ?? null

  const currentProfileId = currentProfile?.profileId
  const latestActionId = state.history.at(-1)?.actionId

  const swipe = useCallback(
    (direction) =>
      mutate('swipe', direction, currentProfileId),
    [mutate, currentProfileId]
  )

  const undoLastSwipe = useCallback(
    () => mutate('undo', null, latestActionId),
    [mutate, latestActionId]
  )

  return {
    ...state,
    score: calculateScore(state.history),
    currentProfile,
    remainingProfiles,
    remainingCount: remainingProfiles.length,
    canUndo: state.history.length > 0,
    isExhausted: remainingProfiles.length === 0,
    swipe,
    undoLastSwipe,
    reload,
  }
}