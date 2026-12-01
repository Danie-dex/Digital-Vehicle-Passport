import { Router } from 'express'
import { prisma } from '../config/database.ts'

const healthRouter = Router()

healthRouter.get('/health', async (_request, response) => {
  let databaseStatus: 'connected' | 'not_configured' | 'unavailable' =
    prisma ? 'unavailable' : 'not_configured'

  if (prisma) {
    try {
      await prisma.$queryRaw`SELECT 1`
      databaseStatus = 'connected'
    } catch (error) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Database health check failed (${errorName}).`)
    }
  }

  response.status(200).json({
    success: true,
    data: {
      status: databaseStatus === 'connected' ? 'ok' : 'degraded',
      database: { status: databaseStatus },
      timestamp: new Date().toISOString(),
    },
  })
})

export default healthRouter
