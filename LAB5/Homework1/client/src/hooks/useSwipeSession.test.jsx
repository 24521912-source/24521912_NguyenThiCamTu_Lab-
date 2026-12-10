import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest'

import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react'

import {
  getProfiles,
  getSwipeHistory,
  createSwipe,
  undoSwipe,
} from '../api/swipeApi.js'

import {
  SESSION_STORAGE_KEY,
  useSwipeSession,
} from './useSwipeSession.js'

import App from '../App.jsx'

vi.mock('../api/swipeApi.js', () => ({
  getProfiles: vi.fn(),
  getSwipeHistory: vi.fn(),
  createSwipe: vi.fn(),
  undoSwipe: vi.fn(),
}))

const profiles = [
  {
    profileId: 'profile-001',
    name: 'Alex Morgan',
    age: 23,
    occupation: 'Developer',
    bio: 'Enjoys technology.',
    interests: ['Music'],
  },
  {
    profileId: 'profile-002',
    name: 'Jamie Parker',
    age: 22,
    occupation: 'Designer',
    bio: 'Enjoys art.',
    interests: ['Art'],
  },
]

const history = [
  {
    actionId: 'action-001',
    sessionId: 'session-test',
    profileId: 'profile-001',
    action: 'LIKE',
    sequence: 1,
  },
]

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()

  localStorage.setItem(
    SESSION_STORAGE_KEY,
    'session-test'
  )

  getProfiles.mockResolvedValue(profiles)
  getSwipeHistory.mockResolvedValue(history)
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

async function readyHook() {
  const hook = renderHook(
    () => useSwipeSession()
  )

  await waitFor(() => {
    expect(hook.result.current.status).toBe('ready')
  })

  return hook
}

test('loads history and derives the correct deck state', async () => {
  const { result } = await readyHook()

  expect(result.current.score).toBe(10)
  expect(result.current.remainingCount).toBe(1)
  expect(result.current.currentProfile.profileId)
    .toBe('profile-002')

  expect(getSwipeHistory).toHaveBeenCalledWith(
    'session-test',
    expect.any(AbortSignal)
  )
})

test('preserves the session ID across remounts', async () => {
  localStorage.clear()
  getSwipeHistory.mockResolvedValue([])

  const first = await readyHook()

  const sessionId = first.result.current.sessionId

  expect(sessionId).toBeTruthy()

  expect(
    localStorage.getItem(SESSION_STORAGE_KEY)
  ).toBe(sessionId)

  first.unmount()

  const second = await readyHook()

  expect(second.result.current.sessionId)
    .toBe(sessionId)
})

test('handles failed API requests', async () => {
  getProfiles.mockRejectedValue(
    new Error('Network failure')
  )

  const { result } = renderHook(
    () => useSwipeSession()
  )

  await waitFor(() => {
    expect(result.current.status).toBe('error')
  })

  expect(result.current.error).toBe('Network failure')
})

test('reloads the session after a failed request', async () => {
  getProfiles.mockRejectedValueOnce(
    new Error('Temporary failure')
  )

  const { result } = renderHook(
    () => useSwipeSession()
  )

  await waitFor(() => {
    expect(result.current.status).toBe('error')
  })

  act(() => {
    result.current.reload()
  })

  await waitFor(() => {
    expect(result.current.status).toBe('ready')
  })

  expect(result.current.error).toBe(null)
  expect(result.current.score).toBe(10)
})

test('aborts pending reads on unmount', async () => {
  getProfiles.mockImplementation(
    () => new Promise(() => {})
  )

  const { unmount } = renderHook(
    () => useSwipeSession()
  )

  await waitFor(() => {
    expect(getProfiles).toHaveBeenCalled()
  })

  const signal = getProfiles.mock.calls[0][0]

  expect(signal.aborted).toBe(false)

  unmount()

  expect(signal.aborted).toBe(true)
})

test('renders persisted history with active controls', async () => {
  render(<App />)

  expect(
    await screen.findByText('Jamie Parker, 22')
  ).toBeTruthy()

  expect(
    screen.getByTestId('score').textContent
  ).toBe('10')

  expect(
    screen.getByRole('button', { name: 'Like' }).disabled
  ).toBe(false)

  expect(
    screen.getByRole('button', { name: 'Undo' }).disabled
  ).toBe(false)
})

test('updates history only after a swipe is confirmed', async () => {
  let resolveRequest

  createSwipe.mockImplementation(
    (payload) =>
      new Promise((resolve) => {
        resolveRequest = () => resolve({
          ...payload,
          sequence: 2,
        })
      })
  )

  const { result } = await readyHook()

  let pending

  act(() => {
    pending = result.current.swipe('right')
  })

  expect(result.current.isMutating).toBe(true)
  expect(result.current.score).toBe(10)
  expect(result.current.history.length).toBe(1)

  await act(async () => {
    resolveRequest()
    await pending
  })

  expect(result.current.score).toBe(20)
  expect(result.current.history.length).toBe(2)
  expect(result.current.isExhausted).toBe(true)
  expect(result.current.isMutating).toBe(false)
})

test('restores a profile after persistent undo', async () => {
  undoSwipe.mockResolvedValue(history[0])

  const { result } = await readyHook()

  await act(async () => {
    await result.current.undoLastSwipe()
  })

  expect(undoSwipe).toHaveBeenCalledWith(
    'session-test',
    'action-001'
  )

  expect(result.current.history.length).toBe(0)
  expect(result.current.score).toBe(0)
  expect(result.current.currentProfile.profileId)
    .toBe('profile-001')
})

test('prevents overlapping swipe and undo requests', async () => {
  let resolveRequest

  createSwipe.mockImplementation(
    (payload) =>
      new Promise((resolve) => {
        resolveRequest = () => resolve({
          ...payload,
          sequence: 2,
        })
      })
  )

  const { result } = await readyHook()

  let pending

  act(() => {
    pending = result.current.swipe('right')
    result.current.swipe('left')
    result.current.undoLastSwipe()
  })

  expect(createSwipe).toHaveBeenCalledTimes(1)
  expect(undoSwipe).not.toHaveBeenCalled()

  await act(async () => {
    resolveRequest()
    await pending
  })

  expect(result.current.history.length).toBe(2)
  expect(result.current.score).toBe(20)
})

test('preserves confirmed history when a swipe fails', async () => {
  createSwipe.mockRejectedValue(
    new Error('Network failure')
  )

  const { result } = await readyHook()

  await act(async () => {
    await result.current.swipe('right')
  })

  expect(result.current.history).toEqual(history)
  expect(result.current.score).toBe(10)
  expect(result.current.needsReload).toBe(true)
  expect(result.current.mutationError)
    .toBe('Network failure')

  await act(async () => {
    await result.current.swipe('right')
  })

  expect(createSwipe).toHaveBeenCalledTimes(1)

  act(() => {
    result.current.reload()
  })

  await waitFor(() => {
    expect(result.current.status).toBe('ready')
  })

  expect(result.current.needsReload).toBe(false)
  expect(result.current.mutationError).toBe(null)
})

test('preserves history when persistent undo fails', async () => {
  undoSwipe.mockRejectedValue(
    new Error('Database unavailable')
  )

  const { result } = await readyHook()

  await act(async () => {
    await result.current.undoLastSwipe()
  })

  expect(result.current.history).toEqual(history)
  expect(result.current.score).toBe(10)
  expect(result.current.canUndo).toBe(true)
  expect(result.current.needsReload).toBe(true)
})

test('requires reconciliation after an unexpected response', async () => {
  createSwipe.mockResolvedValue({
    actionId: 'unexpected-action',
  })

  const { result } = await readyHook()

  await act(async () => {
    await result.current.swipe('right')
  })

  expect(result.current.history).toEqual(history)
  expect(result.current.score).toBe(10)
  expect(result.current.needsReload).toBe(true)

  expect(result.current.mutationError)
    .toBe('Unexpected mutation response.')
})