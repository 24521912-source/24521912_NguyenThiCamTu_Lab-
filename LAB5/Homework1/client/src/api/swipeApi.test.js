import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest'

import {
  getProfiles,
  getSwipeHistory,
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
  const history = [
    { actionId: 'action-001', action: 'LIKE' },
  ]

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