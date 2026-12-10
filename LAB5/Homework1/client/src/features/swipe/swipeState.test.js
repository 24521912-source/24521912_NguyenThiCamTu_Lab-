
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  getActionForDirection,
  calculateScore,
  getRemainingProfiles,
  getCurrentProfile,
  appendSwipe,
  undoLastSwipe,
} from './swipeState.js'

const profiles = Object.freeze([
  Object.freeze({
    profileId: 'profile-001',
    name: 'Alex Morgan',
  }),
  Object.freeze({
    profileId: 'profile-002',
    name: 'Jamie Parker',
  }),
  Object.freeze({
    profileId: 'profile-003',
    name: 'Taylor Reed',
  }),
])

function swipe(history, direction, actionId) {
  return appendSwipe(profiles, history, {
    direction,
    actionId,
    sessionId: 'session-test',
    expectedProfileId:
      getCurrentProfile(profiles, history)?.profileId,
  })
}

test('maps swipe directions to supported actions', () => {
  assert.equal(getActionForDirection('left'), 'PASS')
  assert.equal(getActionForDirection('right'), 'LIKE')
  assert.equal(getActionForDirection('up'), 'SUPER_LIKE')
  assert.equal(getActionForDirection('down'), null)
  assert.equal(getActionForDirection('constructor'), null)
})

test('returns zero score for empty history', () => {
  assert.equal(calculateScore([]), 0)
})

test('applies the original asymmetric score rule', () => {
  assert.equal(calculateScore([{ action: 'LIKE' }]), 10)

  assert.equal(calculateScore([{ action: 'PASS' }]), -5)

  assert.equal(
    calculateScore([{ action: 'SUPER_LIKE' }]),
    -5
  )

  assert.equal(
    calculateScore([
      { action: 'LIKE' },
      { action: 'LIKE' },
      { action: 'PASS' },
      { action: 'SUPER_LIKE' },
    ]),
    10
  )
})

test('appends a swipe without mutating previous history', () => {
  const original = Object.freeze([])

  const updated = swipe(original, 'right', 'action-001')

  assert.notEqual(updated, original)
  assert.equal(original.length, 0)
  assert.equal(updated.length, 1)

  assert.deepEqual(updated[0], {
    actionId: 'action-001',
    sessionId: 'session-test',
    profileId: 'profile-001',
    action: 'LIKE',
    sequence: 1,
  })
})

test('assigns sequential numbers to swipe actions', () => {
  let history = []

  history = swipe(history, 'right', 'action-001')
  history = swipe(history, 'left', 'action-002')
  history = swipe(history, 'up', 'action-003')

  assert.deepEqual(
    history.map((entry) => entry.sequence),
    [1, 2, 3]
  )

  assert.equal(calculateScore(history), 0)
})

test('derives remaining profiles without modifying the deck', () => {
  const history = swipe([], 'right', 'action-001')

  const remaining = getRemainingProfiles(profiles, history)

  assert.equal(profiles.length, 3)

  assert.deepEqual(
    remaining.map((profile) => profile.profileId),
    ['profile-002', 'profile-003']
  )

  assert.equal(
    getCurrentProfile(profiles, history).profileId,
    'profile-002'
  )
})

test('preserves the original order of remaining profiles', () => {
  const history = [
    { profileId: 'profile-002', action: 'PASS' },
  ]

  assert.deepEqual(
    getRemainingProfiles(profiles, history).map(
      (profile) => profile.profileId
    ),
    ['profile-001', 'profile-003']
  )
})

test('undo restores profiles and scores in LIFO order', () => {
  let history = []

  history = swipe(history, 'right', 'action-001')
  history = swipe(history, 'left', 'action-002')
  history = swipe(history, 'up', 'action-003')

  const original = Object.freeze(history)

  history = undoLastSwipe(original)

  assert.equal(original.length, 3)
  assert.equal(history.length, 2)
  assert.equal(calculateScore(history), 5)

  assert.equal(
    getCurrentProfile(profiles, history).profileId,
    'profile-003'
  )

  history = undoLastSwipe(history)

  assert.equal(history.length, 1)
  assert.equal(calculateScore(history), 10)

  assert.equal(
    getCurrentProfile(profiles, history).profileId,
    'profile-002'
  )

  history = undoLastSwipe(history)

  assert.equal(history.length, 0)
  assert.equal(calculateScore(history), 0)

  assert.equal(
    getCurrentProfile(profiles, history).profileId,
    'profile-001'
  )
})

test('undo on empty history is a safe no-op', () => {
  const history = Object.freeze([])

  assert.equal(undoLastSwipe(history), history)
})

test('rejects unsupported swipe directions', () => {
  const history = []

  assert.equal(
    swipe(history, 'down', 'action-001'),
    history
  )
})

test('does not append actions when the deck is exhausted', () => {
  let history = []

  history = swipe(history, 'right', 'action-001')
  history = swipe(history, 'left', 'action-002')
  history = swipe(history, 'up', 'action-003')

  assert.equal(getCurrentProfile(profiles, history), null)

  assert.equal(
    getRemainingProfiles(profiles, history).length,
    0
  )

  assert.equal(
    swipe(history, 'right', 'action-004'),
    history
  )
})

test('prevents duplicate action IDs', () => {
  const history = swipe([], 'right', 'action-001')

  assert.equal(
    swipe(history, 'left', 'action-001'),
    history
  )
})

test('rejects a stale swipe targeting a previous profile', () => {
  const history = swipe([], 'right', 'action-001')

  const updated = appendSwipe(profiles, history, {
    direction: 'left',
    actionId: 'action-002',
    sessionId: 'session-test',
    expectedProfileId: 'profile-001',
  })

  assert.equal(updated, history)
})

test('allows a restored profile to be swiped again', () => {
  let history = []

  history = swipe(history, 'right', 'action-001')
  history = swipe(history, 'left', 'action-002')

  history = undoLastSwipe(history)
  history = swipe(history, 'up', 'action-003')

  assert.equal(history.length, 2)
  assert.equal(history[1].profileId, 'profile-002')
  assert.equal(history[1].action, 'SUPER_LIKE')
  assert.equal(history[1].sequence, 2)
  assert.equal(calculateScore(history), 5)
})
