import { z } from 'zod'
import { loadEnvironment } from './load-env.ts'

loadEnvironment()

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .refine(
      (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
      'DATABASE_URL must be a PostgreSQL connection string.',
    )
    .optional()
    .or(z.literal('')),
})

export const env = environmentSchema.parse(process.env)
