import { defineConfig } from 'prisma/config'
import { loadEnvironment } from './src/config/load-env.ts'

loadEnvironment()

const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node src/scripts/seed.ts',
  },
  ...(databaseUrl ? { datasource: { url: databaseUrl } } : {}),
})
