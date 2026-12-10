
import express from 'express'
import cors from 'cors'

const app = express()

const clientOrigin =
  process.env.CLIENT_ORIGIN || 'http://localhost:5173'

app.disable('x-powered-by')

app.use(
  cors({
    origin: clientOrigin,
  })
)

app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'swipe-deck-api',
  })
})

export default app
