
import app from './app.js'

import {
  connectDatabase,
  disconnectDatabase,
} from './config/database.js'

import Profile from './models/Profile.js'
import Swipe from './models/Swipe.js'

const port = Number(process.env.PORT || 3001)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be a valid TCP port.')
  process.exit(1)
}

async function startServer() {
  try {
    await connectDatabase()

    await Profile.init()
    await Swipe.init()

    const server = app.listen(port, '127.0.0.1', () => {
      console.log(
        `Swipe Deck API running at http://127.0.0.1:${port}`
      )
    })

    server.on('error', (error) => {
      console.error(
        'Failed to start the server:',
        error.code || error.name
      )

      process.exit(1)
    })

    async function shutdown() {
      server.close(async () => {
        await disconnectDatabase()
        process.exit(0)
      })
    }

    process.once('SIGINT', shutdown)
    process.once('SIGTERM', shutdown)
  } catch (error) {
    if (error.code === 'MISSING_MONGODB_URI') {
      console.error(error.message)
    } else {
      console.error(
        'Database startup failed:',
        error.code || error.name
      )
    }

    await disconnectDatabase()
    process.exit(1)
  }
}

await startServer()
