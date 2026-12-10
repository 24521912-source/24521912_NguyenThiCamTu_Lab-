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
} from '@testing-library/react'

import SwipeDeck from './SwipeDeck.jsx'

class TestPointerEvent extends MouseEvent {
  constructor(type, options = {}) {
    super(type, options)

    this.pointerId = options.pointerId ?? 1
    this.pointerType = options.pointerType ?? 'mouse'
    this.isPrimary = options.isPrimary ?? true
  }
}

beforeEach(() => {
  vi.stubGlobal('PointerEvent', TestPointerEvent)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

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

function card() {
  return screen.getByTestId('pointer-swipe-area')
}

function score() {
  return screen.getByTestId('score').textContent
}

function startGesture(options = {}) {
  fireEvent.pointerDown(card(), {
    pointerId: 1,
    clientX: 100,
    clientY: 100,
    button: 0,
    ...options,
  })
}

function endGesture(dx, dy, options = {}) {
  fireEvent.pointerUp(card(), {
    pointerId: 1,
    clientX: 100 + dx,
    clientY: 100 + dy,
    ...options,
  })
}

function gesture(dx, dy, options = {}) {
  startGesture(options)
  endGesture(dx, dy, options)
}

test.each([
  [80, 0, '10'],
  [-80, 0, '-5'],
  [0, -80, '-5'],
])(
  'handles swipe displacement (%s, %s)',
  (dx, dy, expectedScore) => {
    render(<SwipeDeck profiles={profiles} />)

    gesture(dx, dy)

    expect(score()).toBe(expectedScore)
    expect(
      screen.getByText('Jamie Parker, 22')
    ).toBeTruthy()
  }
)

test('supports touch gestures', () => {
  render(<SwipeDeck profiles={profiles} />)

  gesture(90, 0, { pointerType: 'touch' })

  expect(score()).toBe('10')
})

test('ignores short gestures and the exact threshold', () => {
  render(<SwipeDeck profiles={profiles} />)

  gesture(20, 0)
  gesture(50, 0)
  gesture(-50, 0)
  gesture(0, -50)

  expect(score()).toBe('0')
})

test('ignores downward gestures', () => {
  render(<SwipeDeck profiles={profiles} />)

  gesture(0, 100)

  expect(score()).toBe('0')
})

test('uses the dominant axis for diagonal gestures', () => {
  render(<SwipeDeck profiles={profiles} />)

  gesture(100, -60)

  expect(score()).toBe('10')

  gesture(40, -100)

  expect(score()).toBe('5')
})

test('ignores diagonal gestures with equal axes', () => {
  render(<SwipeDeck profiles={profiles} />)

  gesture(80, -80)

  expect(score()).toBe('0')
})

test('ignores cancelled gestures', () => {
  render(<SwipeDeck profiles={profiles} />)

  startGesture()

  fireEvent.pointerCancel(card(), {
    pointerId: 1,
  })

  endGesture(100, 0)

  expect(score()).toBe('0')
})

test('ignores secondary pointers and mouse buttons', () => {
  render(<SwipeDeck profiles={profiles} />)

  gesture(100, 0, { isPrimary: false })
  gesture(100, 0, { button: 2 })

  expect(score()).toBe('0')
})

test('ignores mismatched pointer IDs', () => {
  render(<SwipeDeck profiles={profiles} />)

  startGesture()

  endGesture(100, 0, {
    pointerId: 2,
  })

  expect(score()).toBe('0')
})

test('pointer swipes support the same undo logic', () => {
  render(<SwipeDeck profiles={profiles} />)

  gesture(100, 0)

  fireEvent.click(
    screen.getByRole('button', { name: 'Undo' })
  )

  expect(score()).toBe('0')
  expect(
    screen.getByText('Alex Morgan, 23')
  ).toBeTruthy()
})

test('ignores a gesture after the current profile changes', () => {
  render(<SwipeDeck profiles={profiles} />)

  startGesture()

  fireEvent.keyDown(window, {
    key: 'ArrowRight',
  })

  endGesture(100, 0)

  expect(score()).toBe('10')
  expect(
    screen.getByText('Jamie Parker, 22')
  ).toBeTruthy()
})