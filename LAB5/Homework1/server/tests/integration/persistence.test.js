import {
  describe,
  test,
  before,
  after,
} from 'node:test'

import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import mongoose from 'mongoose'

import app from '../../src/app.js'
import Profile from '../../src/models/Profile.js'
import Swipe from '../../src/models/Swipe.js'

const testUri = process.env.TEST_MONGODB_URI
const databaseName = 'swipe_deck_homework12_test'

const profileId = `test-${randomUUID()}`
const firstSession = randomUUID()
const secondSession = randomUUID()

let server
let baseUrl
let databaseReady = false

async function connect() {
  await mongoose.connect(testUri, {
    dbName: databaseName,
    serverSelectionTimeoutMS: 5000,
  })

  assert.equal(
    mongoose.connection.name,
    databaseName
  )

  databaseReady = true
}

async function startServer() {
  server = app.listen(0, '127.0.0.1')

  await once(server, 'listening')

  baseUrl =
    `http://127.0.0.1:${server.address().port}`
}

async function stopServer() {
  if (!server?.listening) {
    return
  }

  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  })

  server = undefined
}

async function restartConnection() {
  await stopServer()
  await mongoose.disconnect()
  await connect()
  await startServer()
}

async function request(path, options = {}) {
  const response = await fetch(
    `${baseUrl}${path}`,
    options
  )

  return {
    status: response.status,
    body: await response.json(),
  }
}

function createSwipe(sessionId, actionId) {
  return request('/api/swipe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sessionId,
      actionId,
      profileId,
      action: 'LIKE',
    }),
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
  'Database persistence regression',
  { skip: !testUri },
  () => {
    before(async () => {
      await connect()

      await Profile.init()
      await Swipe.init()

      await Profile.create({
        profileId,
        name: 'Persistence Test Profile',
        age: 23,
        occupation: 'Student',
        bio: 'Integration test profile.',
        interests: ['Technology'],
        displayOrder: 1,
      })

      await startServer()
    })

    after(async () => {
      try {
        await stopServer()

        if (databaseReady) {
          if (mongoose.connection.readyState !== 1) {
            await connect()
          }

          await Swipe.deleteMany({
            sessionId: {
              $in: [firstSession, secondSession],
            },
          })

          await Profile.deleteOne({ profileId })
        }
      } finally {
        await mongoose.disconnect()
      }
    })

    test('swipe and undo survive database reconnections', async () => {
      const actionId = randomUUID()

      const created = await createSwipe(
        firstSession,
        actionId
      )

      assert.equal(created.status, 201)

      await restartConnection()

      const restored = await getHistory(firstSession)

      assert.equal(restored.status, 200)
      assert.equal(restored.body.length, 1)
      assert.deepEqual(restored.body[0], created.body)

      const undone = await undoSwipe(
        firstSession,
        actionId
      )

      assert.equal(undone.status, 200)

      await restartConnection()

      const history = await getHistory(firstSession)

      assert.equal(history.status, 200)
      assert.deepEqual(history.body, [])
    })

    test('concurrent undo requests remove an action only once', async () => {
      const actionId = randomUUID()

      const created = await createSwipe(
        secondSession,
        actionId
      )

      assert.equal(created.status, 201)

      const results = await Promise.all([
        undoSwipe(secondSession, actionId),
        undoSwipe(secondSession, actionId),
      ])

      const statuses = results
        .map((result) => result.status)
        .sort((a, b) => a - b)

      assert.deepEqual(statuses, [200, 404])

      const history = await getHistory(secondSession)

      assert.equal(history.status, 200)
      assert.deepEqual(history.body, [])
    })
  }
)