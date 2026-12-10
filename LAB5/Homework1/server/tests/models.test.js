
import test from 'node:test'
import assert from 'node:assert/strict'

import Profile from '../src/models/Profile.js'
import Swipe from '../src/models/Swipe.js'

const validProfile = {
  profileId: 'profile-001',
  name: 'Alex Morgan',
  age: 23,
  occupation: 'Software Developer',
  bio: 'Enjoys music and photography.',
  interests: ['Music', 'Photography'],
  displayOrder: 1,
}

const validSwipe = {
  actionId: 'action-001',
  sessionId: 'session-001',
  profileId: 'profile-001',
  action: 'LIKE',
  sequence: 1,
}

test('Profile accepts valid profile data', () => {
  const profile = new Profile(validProfile)

  assert.equal(profile.validateSync(), undefined)
})

test('Profile requires a stable profile ID', () => {
  const profile = new Profile({
    ...validProfile,
    profileId: undefined,
  })

  assert.ok(profile.validateSync()?.errors.profileId)
})

test('Profile rejects an age below 18', () => {
  const profile = new Profile({
    ...validProfile,
    age: 17,
  })

  assert.ok(profile.validateSync()?.errors.age)
})

test('Swipe accepts every supported action', () => {
  for (const action of ['LIKE', 'PASS', 'SUPER_LIKE']) {
    const swipe = new Swipe({
      ...validSwipe,
      action,
    })

    assert.equal(swipe.validateSync(), undefined)
  }
})

test('Swipe rejects an unsupported action', () => {
  const swipe = new Swipe({
    ...validSwipe,
    action: 'UNKNOWN',
  })

  assert.ok(swipe.validateSync()?.errors.action)
})

test('Swipe requires a session ID', () => {
  const swipe = new Swipe({
    ...validSwipe,
    sessionId: undefined,
  })

  assert.ok(swipe.validateSync()?.errors.sessionId)
})

test('Swipe requires an action ID', () => {
  const swipe = new Swipe({
    ...validSwipe,
    actionId: undefined,
  })

  assert.ok(swipe.validateSync()?.errors.actionId)
})

test('Swipe rejects an invalid sequence', () => {
  for (const sequence of [0, -1, 1.5]) {
    const swipe = new Swipe({
      ...validSwipe,
      sequence,
    })

    assert.ok(swipe.validateSync()?.errors.sequence)
  }
})
