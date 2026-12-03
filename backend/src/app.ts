import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env.ts'
import { errorHandler, notFoundHandler } from './middleware/error-handler.ts'
import { createApiRateLimiter } from './middleware/rate-limit.ts'
import authRouter from './routes/auth.routes.ts'
import contributorsRouter from './routes/contributors.routes.ts'
import eventsRouter from './routes/events.routes.ts'
import healthRouter from './routes/health.routes.ts'
import vehiclesRouter from './routes/vehicles.routes.ts'
import verificationRouter from './routes/verification.routes.ts'
import dashboardRouter from './routes/dashboard.routes.ts'
import adminRouter from './routes/admin.routes.ts'

const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }))
app.use(express.json({ limit: '1mb' }))
morgan.token('path', (request) => request.url?.split('?')[0] ?? '/')
app.use(morgan(':method :path :status :response-time ms'))
app.use('/api', createApiRateLimiter())
app.use('/api', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/contributors', contributorsRouter)
app.use('/api/vehicles', vehiclesRouter)
app.use('/api', eventsRouter)
app.use('/api/verify', verificationRouter)
app.use('/api/dashboard', dashboardRouter)
app.use('/api/admin', adminRouter)

app.use('/api', notFoundHandler)
app.use(errorHandler)

export default app
