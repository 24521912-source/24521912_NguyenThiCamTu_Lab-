import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest'

import {
  getProfiles,
  getSwipeHistory,
  createSwipe,
  undoSwipe,
} from './swipeApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

const action = {
  actionId: 'action-001',
  sessionId: 'session-001',
  profileId: 'profile-001',
  action: 'LIKE',
}

test('fetches profiles from the API', async () => {
  const profiles = [
    { profileId: 'profile-001', name: 'Alex Morgan' },
  ]

  const fetchMock = vi.fn().mockResolvedValue(
    mockResponse(profiles)
  )

  vi.stubGlobal('fetch', fetchMock)

  expect(await getProfiles()).toEqual(profiles)

  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/profiles$/),
    { signal: undefined }
  )
})

test('fetches history for the correct session', async () => {
  const history = [{ ...action, sequence: 1 }]

  const fetchMock = vi.fn().mockResolvedValue(
    mockResponse(history)
  )

  vi.stubGlobal('fetch', fetchMock)

  expect(await getSwipeHistory('session-001'))
    .toEqual(history)

  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/swipes\/session-001$/),
    { signal: undefined }
  )
})

test('rejects unsuccessful HTTP responses', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      mockResponse({ error: 'Database unavailable.' }, 503)
    )
  )

  await expect(getProfiles()).rejects.toMatchObject({
    name: 'ApiError',
    status: 503,
    message: 'Database unavailable.',
  })
})

test('propagates network failures', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(
      new Error('Network failure')
    )
  )

  await expect(getProfiles()).rejects.toThrow(
    'Network failure'
  )
})

test('passes the abort signal to fetch', async () => {
  const controller = new AbortController()

  const fetchMock = vi.fn().mockResolvedValue(
    mockResponse([])
  )

  vi.stubGlobal('fetch', fetchMock)

  await getProfiles(controller.signal)

  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/profiles$/),
    { signal: controller.signal }
  )
})

test('rejects an invalid profiles response', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(mockResponse({}))
  )

  await expect(getProfiles()).rejects.toThrow(
    'Invalid profiles response.'
  )
})

test('rejects an invalid history response', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(mockResponse({}))
  )

  await expect(
    getSwipeHistory('session-001')
  ).rejects.toThrow(
    'Invalid swipe history response.'
  )
})

test('creates a persisted swipe using POST', async () => {
  const confirmed = { ...action, sequence: 1 }

  const fetchMock = vi.fn().mockResolvedValue(
    mockResponse(confirmed, 201)
  )

  vi.stubGlobal('fetch', fetchMock)

  expect(await createSwipe(action)).toEqual(confirmed)

  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/swipe$/),
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(action),
    }
  )
})

test('undoes the expected action using DELETE', async () => {
  const confirmed = { ...action, sequence: 1 }

  const fetchMock = vi.fn().mockResolvedValue(
    mockResponse(confirmed)
  )

  vi.stubGlobal('fetch', fetchMock)

  expect(
    await undoSwipe('session-001', 'action-001')
  ).toEqual(confirmed)

  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(
      /\/api\/swipes\/session-001\/latest\/action-001$/
    ),
    { method: 'DELETE' }
  )
})

test('rejects duplicate swipe conflicts', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      mockResponse(
        { error: 'Action already exists.' },
        409
      )
    )
  )

  await expect(
    createSwipe(action)
  ).rejects.toMatchObject({
    status: 409,
    message: 'Action already exists.',
  })
})