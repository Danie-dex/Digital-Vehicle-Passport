import { Router } from 'express'
import { prisma } from '../config/database.ts'
import { createSupabaseStorageService } from '../services/supabase-storage.service.ts'

const healthRouter = Router()
const storage = createSupabaseStorageService()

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

  let storageStatus: 'connected' | 'not_configured' | 'unavailable' | 'misconfigured' =
    storage ? 'unavailable' : 'not_configured'

  if (storage) {
    try {
      storageStatus = await storage.getStatus()
    } catch (error) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Storage health check failed (${errorName}).`)
    }
  }

  response.status(200).json({
    success: true,
    data: {
      status:
        databaseStatus === 'connected' && storageStatus === 'connected'
          ? 'ok'
          : 'degraded',
      database: { status: databaseStatus },
      storage: { status: storageStatus },
      timestamp: new Date().toISOString(),
    },
  })
})

export default healthRouter
