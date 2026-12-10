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
} from '../api/swipeApi.js'

import {
  SESSION_STORAGE_KEY,
  useSwipeSession,
} from './useSwipeSession.js'

import App from '../App.jsx'

vi.mock('../api/swipeApi.js', () => ({
  getProfiles: vi.fn(),
  getSwipeHistory: vi.fn(),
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

  getProfiles.mockResolvedValue(profiles)
  getSwipeHistory.mockResolvedValue(history)
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

test('loads history and derives the correct deck state', async () => {
  localStorage.setItem(
    SESSION_STORAGE_KEY,
    'session-test'
  )

  const { result } = renderHook(
    () => useSwipeSession()
  )

  await waitFor(() => {
    expect(result.current.status).toBe('ready')
  })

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
  getSwipeHistory.mockResolvedValue([])

  const first = renderHook(
    () => useSwipeSession()
  )

  await waitFor(() => {
    expect(first.result.current.status).toBe('ready')
  })

  const sessionId = first.result.current.sessionId

  expect(sessionId).toBeTruthy()

  expect(
    localStorage.getItem(SESSION_STORAGE_KEY)
  ).toBe(sessionId)

  first.unmount()

  const second = renderHook(
    () => useSwipeSession()
  )

  await waitFor(() => {
    expect(second.result.current.status).toBe('ready')
  })

  expect(second.result.current.sessionId).toBe(sessionId)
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

test('renders persisted history in the application', async () => {
  localStorage.setItem(
    SESSION_STORAGE_KEY,
    'session-test'
  )

  render(<App />)

  expect(
    await screen.findByText('Jamie Parker, 22')
  ).toBeTruthy()

  expect(
    screen.getByTestId('score').textContent
  ).toBe('10')

  expect(
    screen.getByRole('button', { name: 'Like' }).disabled
  ).toBe(true)

  expect(
    screen.getByRole('button', { name: 'Undo' }).disabled
  ).toBe(true)
})