
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'

import app from '../src/app.js'
import Profile from '../src/models/Profile.js'
import Swipe from '../src/models/Swipe.js'

const testUri = process.env.TEST_MONGODB_URI
const testDatabase = 'swipe_deck_homework12_test'
const runId = randomUUID()

const profileIds = [
  `test-${runId}-1`,
  `test-${runId}-2`,
  `test-${runId}-3`,
]

const sessionIds = []

let server
let baseUrl
let databaseReady = false

function createSession() {
  const sessionId = randomUUID()

  sessionIds.push(sessionId)

  return sessionId
}

function createAction(sessionId, profileId, action = 'LIKE') {
  return {
    actionId: randomUUID(),
    sessionId,
    profileId,
    action,
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  return {
    status: response.status,
    body: await response.json(),
  }
}

function postSwipe(payload) {
  return request('/api/swipe', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

function getHistory(sessionId) {
  return request(`/api/swipes/${sessionId}`)
}

function undoSwipe(sessionId, actionId) {
  return request(
    `/api/swipes/${sessionId}/latest/${actionId}`,
    { method: 'DELETE' }
  )
}

describe(
  'Swipe persistence API',
  { skip: !testUri },
  () => {
    before(async () => {
      await mongoose.connect(testUri, {
        dbName: testDatabase,
        serverSelectionTimeoutMS: 5000,
      })

      assert.equal(
        mongoose.connection.name,
        testDatabase
      )

      databaseReady = true

      await Profile.init()
      await Swipe.init()

      await Profile.insertMany(
        profileIds.map((profileId, index) => ({
          profileId,
          name: `Test Profile ${index + 1}`,
          age: 23,
          occupation: 'Student',
          bio: 'Integration test profile.',
          interests: ['Technology'],
          displayOrder: index + 1,
        }))
      )

      server = app.listen(0, '127.0.0.1')

      await once(server, 'listening')

      baseUrl = `http://127.0.0.1:${server.address().port}`
    })

    after(async () => {
      try {
        if (server?.listening) {
          await new Promise((resolve, reject) => {
            server.close((error) => {
              if (error) {
                reject(error)
              } else {
                resolve()
              }
            })
          })
        }

        if (databaseReady) {
          await Swipe.deleteMany({
            sessionId: { $in: sessionIds },
          })

          await Profile.deleteMany({
            profileId: { $in: profileIds },
          })
        }
      } finally {
        await mongoose.disconnect()
      }
    })

    test('creates a swipe and retrieves persisted history', async () => {
      const sessionId = createSession()
      const payload = createAction(
        sessionId,
        profileIds[0]
      )

      const created = await postSwipe(payload)

      assert.equal(created.status, 201)

      assert.deepEqual(created.body, {
        ...payload,
        sequence: 1,
      })

      const history = await getHistory(sessionId)

      assert.equal(history.status, 200)
      assert.equal(history.body.length, 1)
      assert.deepEqual(history.body[0], created.body)

      const stored = await Swipe.findOne({
        actionId: payload.actionId,
      }).lean()

      assert.equal(stored.action, 'LIKE')
    })

    test('rejects invalid actions and missing fields', async () => {
      const sessionId = createSession()

      const invalidAction = await postSwipe({
        ...createAction(sessionId, profileIds[0]),
        action: 'UNKNOWN',
      })

      assert.equal(invalidAction.status, 400)

      const missingFields = await postSwipe({
        sessionId,
        action: 'LIKE',
      })

      assert.equal(missingFields.status, 400)

      const history = await getHistory(sessionId)

      assert.equal(history.body.length, 0)
    })

    test('rejects a profile that does not exist', async () => {
      const sessionId = createSession()

      const result = await postSwipe(
        createAction(sessionId, `missing-${runId}`)
      )

      assert.equal(result.status, 404)
    })

    test('prevents duplicate swipe actions', async () => {
      const sessionId = createSession()
      const payload = createAction(
        sessionId,
        profileIds[0]
      )

      assert.equal(
        (await postSwipe(payload)).status,
        201
      )

      assert.equal(
        (await postSwipe(payload)).status,
        409
      )

      const duplicateProfile = await postSwipe(
        createAction(sessionId, profileIds[0], 'PASS')
      )

      assert.equal(duplicateProfile.status, 409)

      const history = await getHistory(sessionId)

      assert.equal(history.body.length, 1)
    })

    test('undo follows LIFO order and restores sequence', async () => {
      const sessionId = createSession()

      const first = createAction(
        sessionId,
        profileIds[0],
        'LIKE'
      )

      const second = createAction(
        sessionId,
        profileIds[1],
        'PASS'
      )

      assert.equal((await postSwipe(first)).status, 201)
      assert.equal((await postSwipe(second)).status, 201)

      const incorrectUndo = await undoSwipe(
        sessionId,
        first.actionId
      )

      assert.equal(incorrectUndo.status, 409)

      const undo = await undoSwipe(
        sessionId,
        second.actionId
      )

      assert.equal(undo.status, 200)
      assert.equal(undo.body.actionId, second.actionId)

      const history = await getHistory(sessionId)

      assert.equal(history.body.length, 1)
      assert.equal(history.body[0].actionId, first.actionId)

      const restored = await postSwipe(
        createAction(sessionId, profileIds[1], 'SUPER_LIKE')
      )

      assert.equal(restored.status, 201)
      assert.equal(restored.body.sequence, 2)

      assert.equal(
        (await undoSwipe(
          sessionId,
          restored.body.actionId
        )).status,
        200
      )

      assert.equal(
        (await undoSwipe(sessionId, first.actionId)).status,
        200
      )

      assert.equal(
        (await undoSwipe(sessionId, first.actionId)).status,
        404
      )
    })

    test('undo cannot remove a different session action', async () => {
      const firstSession = createSession()
      const secondSession = createSession()

      const first = createAction(
        firstSession,
        profileIds[0]
      )

      const second = createAction(
        secondSession,
        profileIds[0]
      )

      assert.equal((await postSwipe(first)).status, 201)
      assert.equal((await postSwipe(second)).status, 201)

      const result = await undoSwipe(
        secondSession,
        first.actionId
      )

      assert.equal(result.status, 409)

      assert.equal(
        (await getHistory(firstSession)).body.length,
        1
      )

      assert.equal(
        (await getHistory(secondSession)).body.length,
        1
      )
    })

    test('serializes concurrent swipe requests', async () => {
      const sessionId = createSession()

      const results = await Promise.all([
        postSwipe(
          createAction(sessionId, profileIds[0], 'LIKE')
        ),
        postSwipe(
          createAction(sessionId, profileIds[1], 'PASS')
        ),
      ])

      assert.deepEqual(
        results.map((result) => result.status),
        [201, 201]
      )

      const history = await getHistory(sessionId)

      assert.deepEqual(
        history.body.map((action) => action.sequence),
        [1, 2]
      )
    })

    test('returns a JSON error for malformed requests', async () => {
      const result = await request('/api/swipe', {
        method: 'POST',
        body: '{invalid-json',
      })

      assert.equal(result.status, 400)
      assert.equal(typeof result.body.error, 'string')
    })
  }
)
