import { defineConfig } from 'prisma/config'
import { env } from './src/config/env.ts'

const databaseUrl = env.DIRECT_URL || env.DATABASE_URL

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node src/scripts/seed.ts',
  },
  ...(databaseUrl ? { datasource: { url: databaseUrl } } : {}),
})
