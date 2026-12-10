import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest'

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'

import App from '../../App.jsx'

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
  {
    profileId: 'profile-003',
    name: 'Taylor Reed',
    age: 24,
    occupation: 'Student',
    bio: 'Enjoys reading.',
    interests: ['Books'],
  },
]

let persistedHistory
let loseSwipeResponse
let failUndo

class TestPointerEvent extends MouseEvent {
  constructor(type, options = {}) {
    super(type, options)

    this.pointerId = options.pointerId ?? 1
    this.pointerType = options.pointerType ?? 'mouse'
    this.isPrimary = options.isPrimary ?? true
  }
}

function response(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

beforeEach(() => {
  persistedHistory = []
  loseSwipeResponse = false
  failUndo = false

  localStorage.clear()

  localStorage.setItem(
    'swipe-deck-session-id',
    'integration-session'
  )

  vi.stubGlobal('PointerEvent', TestPointerEvent)

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options = {}) => {
      const path = new URL(url).pathname
      const method = options.method || 'GET'

      if (path === '/api/profiles') {
        return response(profiles)
      }

      if (
        method === 'GET' &&
        path === '/api/swipes/integration-session'
      ) {
        return response([...persistedHistory])
      }

      if (
        method === 'POST' &&
        path === '/api/swipe'
      ) {
        const payload = JSON.parse(options.body)

        const entry = {
          ...payload,
          sequence:
            (persistedHistory.at(-1)?.sequence ?? 0) + 1,
        }

        persistedHistory = [
          ...persistedHistory,
          entry,
        ]

        if (loseSwipeResponse) {
          throw new Error('Connection lost')
        }

        return response(entry, 201)
      }

      if (
        method === 'DELETE' &&
        path.startsWith(
          '/api/swipes/integration-session/latest/'
        )
      ) {
        if (failUndo) {
          return response(
            { error: 'Database unavailable' },
            503
          )
        }

        const latest = persistedHistory.at(-1)

        if (
          !latest ||
          latest.actionId !== path.split('/').at(-1)
        ) {
          return response(
            { error: 'Invalid undo' },
            409
          )
        }

        persistedHistory = persistedHistory.slice(0, -1)

        return response(latest)
      }

      return response({ error: 'Not found' }, 404)
    })
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

function click(name) {
  fireEvent.click(
    screen.getByRole('button', { name })
  )
}

function score() {
  return screen.getByTestId('score').textContent
}

async function expectScore(value) {
  await waitFor(() => {
    expect(score()).toBe(String(value))
  })
}

test('buttons, keyboard and pointer share persisted history', async () => {
  const first = render(<App />)

  await screen.findByText('Alex Morgan, 23')

  click('Like')

  await screen.findByText('Jamie Parker, 22')
  await expectScore(10)

  fireEvent.keyDown(window, {
    key: 'ArrowLeft',
  })

  await screen.findByText('Taylor Reed, 24')
  await expectScore(5)

  const card = screen.getByTestId('pointer-swipe-area')

  fireEvent.pointerDown(card, {
    pointerId: 1,
    button: 0,
    clientX: 100,
    clientY: 200,
  })

  fireEvent.pointerUp(card, {
    pointerId: 1,
    clientX: 100,
    clientY: 100,
  })

  await screen.findByText('No more profiles')
  await expectScore(0)

  expect(
    persistedHistory.map((entry) => entry.action)
  ).toEqual([
    'LIKE',
    'PASS',
    'SUPER_LIKE',
  ])

  first.unmount()

  render(<App />)

  await screen.findByText('No more profiles')
  await expectScore(0)

  fireEvent.keyDown(window, {
    key: 'Backspace',
  })

  await screen.findByText('Taylor Reed, 24')
  await expectScore(5)

  click('Undo')

  await screen.findByText('Jamie Parker, 22')
  await expectScore(10)

  click('Undo')

  await screen.findByText('Alex Morgan, 23')
  await expectScore(0)

  expect(persistedHistory).toEqual([])
})

test('reload reconciles a saved action after its response is lost', async () => {
  render(<App />)

  await screen.findByText('Alex Morgan, 23')

  loseSwipeResponse = true

  click('Like')

  await screen.findByRole('alert')

  expect(score()).toBe('0')
  expect(persistedHistory.length).toBe(1)

  expect(
    screen.getByRole('button', { name: 'Like' }).disabled
  ).toBe(true)

  loseSwipeResponse = false

  click('Reload history')

  await screen.findByText('Jamie Parker, 22')
  await expectScore(10)
})

test('failed persistent undo preserves confirmed history', async () => {
  render(<App />)

  await screen.findByText('Alex Morgan, 23')

  click('Like')

  await screen.findByText('Jamie Parker, 22')
  await expectScore(10)

  failUndo = true

  click('Undo')

  await screen.findByRole('alert')

  expect(score()).toBe('10')
  expect(persistedHistory.length).toBe(1)

  expect(
    screen.getByRole('button', { name: 'Undo' }).disabled
  ).toBe(true)

  failUndo = false

  click('Reload history')

  await screen.findByText('Jamie Parker, 22')

  click('Undo')

  await screen.findByText('Alex Morgan, 23')
  await expectScore(0)

  expect(persistedHistory).toEqual([])
})