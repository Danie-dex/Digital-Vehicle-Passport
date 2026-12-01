import app from './app.ts'
import { prisma } from './config/database.ts'
import { env } from './config/env.ts'

const server = app.listen(env.PORT, () => {
  console.log(`Digital Vehicle Passport API listening on port ${env.PORT}.`)
})

function shutdown(): void {
  server.close(() => {
    void prisma?.$disconnect().catch((error: unknown) => {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Database shutdown failed (${errorName}).`)
      process.exitCode = 1
    })
  })
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
