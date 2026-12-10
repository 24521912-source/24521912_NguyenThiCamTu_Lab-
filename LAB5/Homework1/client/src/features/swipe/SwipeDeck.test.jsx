import { afterEach, describe, expect, test } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'

import SwipeDeck from './SwipeDeck.jsx'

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
    bio: 'Enjoys creative projects.',
    interests: ['Art'],
  },
]

function click(name) {
  fireEvent.click(
    screen.getByRole('button', { name })
  )
}

function score() {
  return screen.getByTestId('score').textContent
}

describe('SwipeDeck', () => {
  test('displays the first profile and initial score', () => {
    render(<SwipeDeck profiles={profiles} />)

    expect(screen.getByText('Alex Morgan, 23')).toBeTruthy()
    expect(score()).toBe('0')
    expect(screen.getByRole('button', { name: 'Undo' }).disabled)
      .toBe(true)
  })

  test('like adds ten points and advances the deck', () => {
    render(<SwipeDeck profiles={profiles} />)

    click('Like')

    expect(score()).toBe('10')
    expect(screen.getByText('Jamie Parker, 22')).toBeTruthy()
  })

  test('pass subtracts five points', () => {
    render(<SwipeDeck profiles={profiles} />)

    click('Pass')

    expect(score()).toBe('-5')
  })

  test('super like subtracts five points', () => {
    render(<SwipeDeck profiles={profiles} />)

    click('Super Like')

    expect(score()).toBe('-5')
  })

  test('undo restores the latest profile and score', () => {
    render(<SwipeDeck profiles={profiles} />)

    click('Like')
    click('Pass')
    click('Undo')

    expect(score()).toBe('10')
    expect(screen.getByText('Jamie Parker, 22')).toBeTruthy()

    click('Undo')

    expect(score()).toBe('0')
    expect(screen.getByText('Alex Morgan, 23')).toBeTruthy()
  })

  test('disables swipe controls when the deck is exhausted', () => {
    render(<SwipeDeck profiles={profiles} />)

    click('Like')
    click('Pass')

    expect(screen.getByText('No more profiles')).toBeTruthy()

    for (const name of ['Like', 'Pass', 'Super Like']) {
      expect(screen.getByRole('button', { name }).disabled)
        .toBe(true)
    }

    expect(screen.getByRole('button', { name: 'Undo' }).disabled)
      .toBe(false)
  })

  test('handles an empty profile list', () => {
    render(<SwipeDeck profiles={[]} />)

    expect(screen.getByText('No more profiles')).toBeTruthy()
    expect(score()).toBe('0')
    expect(screen.getByRole('button', { name: 'Undo' }).disabled)
      .toBe(true)
  })
})