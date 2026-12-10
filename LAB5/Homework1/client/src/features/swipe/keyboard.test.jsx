import { afterEach, expect, test, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'

import SwipeDeck from './SwipeDeck.jsx'
import SwipeListeners from './SwipeListeners.jsx'

afterEach(cleanup)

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

function pressKey(key, options = {}) {
  fireEvent.keyDown(window, { key, ...options })
}

function score() {
  return screen.getByTestId('score').textContent
}

test.each([
  ['ArrowLeft', '-5'],
  ['ArrowRight', '10'],
  ['ArrowUp', '-5'],
])('%s triggers the correct swipe', (key, expected) => {
  render(<SwipeDeck profiles={profiles} />)

  pressKey(key)

  expect(score()).toBe(expected)
  expect(screen.getByText('Jamie Parker, 22')).toBeTruthy()
})

test('Backspace restores the latest profile', () => {
  render(<SwipeDeck profiles={profiles} />)

  pressKey('ArrowRight')
  pressKey('ArrowLeft')
  pressKey('Backspace')

  expect(score()).toBe('10')
  expect(screen.getByText('Jamie Parker, 22')).toBeTruthy()

  pressKey('Backspace')

  expect(score()).toBe('0')
  expect(screen.getByText('Alex Morgan, 23')).toBeTruthy()
})

test('ignores repeated keyboard events', () => {
  render(<SwipeDeck profiles={profiles} />)

  pressKey('ArrowRight')
  pressKey('ArrowRight', { repeat: true })

  expect(score()).toBe('10')
  expect(screen.getByText('Jamie Parker, 22')).toBeTruthy()
})

test('ignores keyboard events inside editable elements', () => {
  render(
    <>
      <input aria-label="Search" />
      <textarea aria-label="Notes" />
      <div contentEditable suppressContentEditableWarning>
        Editable text
      </div>
      <SwipeDeck profiles={profiles} />
    </>
  )

  const targets = [
    screen.getByRole('textbox', { name: 'Search' }),
    screen.getByRole('textbox', { name: 'Notes' }),
    screen.getByText('Editable text'),
  ]

  for (const target of targets) {
    fireEvent.keyDown(target, { key: 'ArrowRight' })
  }

  expect(score()).toBe('0')
})

test('ignores unsupported keys and modifier shortcuts', () => {
  render(<SwipeDeck profiles={profiles} />)

  pressKey('ArrowDown')
  pressKey('Enter')
  pressKey('ArrowRight', { ctrlKey: true })
  pressKey('ArrowRight', { altKey: true })

  expect(score()).toBe('0')
})

test('handles exhausted decks and empty history', () => {
  render(<SwipeDeck profiles={profiles} />)

  pressKey('Backspace')
  pressKey('ArrowRight')
  pressKey('ArrowRight')
  pressKey('ArrowRight')

  expect(score()).toBe('20')
  expect(screen.getByText('No more profiles')).toBeTruthy()

  pressKey('Backspace')

  expect(score()).toBe('10')
})

test('removes keyboard listeners on unmount', () => {
  const swipe = vi.fn()
  const undo = vi.fn()

  const { unmount } = render(
    <SwipeListeners
      swipe={swipe}
      undoLastSwipe={undo}
    />
  )

  pressKey('ArrowRight')

  expect(swipe).toHaveBeenCalledTimes(1)

  unmount()

  pressKey('ArrowRight')
  pressKey('Backspace')

  expect(swipe).toHaveBeenCalledTimes(1)
  expect(undo).not.toHaveBeenCalled()
})