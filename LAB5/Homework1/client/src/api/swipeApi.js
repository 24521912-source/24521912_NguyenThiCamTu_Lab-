const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://127.0.0.1:3001'
).replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request(path, options = {}) {
  const response = await fetch(
    `${API_BASE_URL}${path}`,
    options
  )

  if (!response.ok) {
    const body = await response.json().catch(() => null)

    throw new ApiError(
      typeof body?.error === 'string'
        ? body.error
        : `Request failed with HTTP ${response.status}.`,
      response.status
    )
  }

  return response.json()
}

export async function getProfiles(signal) {
  const profiles = await request('/api/profiles', {
    signal,
  })

  if (!Array.isArray(profiles)) {
    throw new Error('Invalid profiles response.')
  }

  return profiles
}

export async function getSwipeHistory(sessionId, signal) {
  const history = await request(
    `/api/swipes/${encodeURIComponent(sessionId)}`,
    { signal }
  )

  if (!Array.isArray(history)) {
    throw new Error('Invalid swipe history response.')
  }

  return history
}

export function createSwipe(payload) {
  return request('/api/swipe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
}

export function undoSwipe(sessionId, actionId) {
  return request(
    `/api/swipes/${encodeURIComponent(sessionId)}/latest/${encodeURIComponent(actionId)}`,
    { method: 'DELETE' }
  )
}