import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.ts'
import { env } from './env.ts'

export const prisma = env.DATABASE_URL
  ? new PrismaClient({
      adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
    })
  : undefined
