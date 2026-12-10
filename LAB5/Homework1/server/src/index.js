
import app from './app.js'

const port = Number(process.env.PORT || 3001)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be a valid TCP port.')
  process.exit(1)
}

const server = app.listen(port, '127.0.0.1', () => {
  console.log(
    `Swipe Deck API running at http://127.0.0.1:${port}`
  )
})

server.on('error', (error) => {
  console.error('Failed to start the server:', error.message)
  process.exit(1)
})
