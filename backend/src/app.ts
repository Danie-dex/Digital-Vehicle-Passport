import cors from 'cors'
import express, { type ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env.ts'
import healthRouter from './routes/health.routes.ts'

const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use(morgan(':method :url :status :response-time ms'))
app.use('/api', healthRouter)

app.use((_request, response) => {
  response.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'The requested API route was not found.',
    },
  })
})

const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  const errorName = error instanceof Error ? error.name : 'UnknownError'
  console.error(`Unhandled API error (${errorName}).`)

  response.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  })
}

app.use(errorHandler)

export default app
