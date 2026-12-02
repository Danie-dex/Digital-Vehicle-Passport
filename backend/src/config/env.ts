import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { loadEnvironment } from './load-env.ts'

loadEnvironment()

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(120),
  JWT_SECRET: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(32).optional(),
  ),
  DATABASE_URL: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z
      .string()
      .url()
      .refine(
        (value) =>
          value.startsWith('postgresql://') || value.startsWith('postgres://'),
        'DATABASE_URL must be a PostgreSQL connection string.',
      )
      .optional(),
  ),
  DIRECT_URL: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z
      .string()
      .url()
      .refine(
        (value) =>
          value.startsWith('postgresql://') || value.startsWith('postgres://'),
        'DIRECT_URL must be a PostgreSQL connection string.',
      )
      .optional(),
  ),
  SUPABASE_URL: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().url().optional(),
  ),
  SUPABASE_SECRET_KEY: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  SUPABASE_STORAGE_BUCKET: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)
    .default('vehicle-evidence'),
  SUPABASE_STORAGE_FILE_SIZE_LIMIT: z.coerce
    .number()
    .int()
    .positive()
    .max(50 * 1024 * 1024)
    .default(10 * 1024 * 1024),
  RPC_URL: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z
      .string()
      .url()
      .refine((value) => value.startsWith('http://') || value.startsWith('https://'))
      .optional(),
  ),
  CHAIN_ID: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  ),
  CONTRACT_ADDRESS: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().regex(/^0x[0-9a-fA-F]{40}$/).optional(),
  ),
  BLOCKCHAIN_SIGNER_PRIVATE_KEY: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().regex(/^0x[0-9a-fA-F]{64}$/).optional(),
  ),
})
  .superRefine((config, context) => {
    if (config.NODE_ENV === 'production' && !config.JWT_SECRET) {
      context.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be configured in production.',
      })
    }

    if (Boolean(config.SUPABASE_URL) !== Boolean(config.SUPABASE_SECRET_KEY)) {
      context.addIssue({
        code: 'custom',
        path: ['SUPABASE_SECRET_KEY'],
        message: 'SUPABASE_URL and SUPABASE_SECRET_KEY must be configured together.',
      })
    }

    const blockchainSettings = [
      config.RPC_URL,
      config.CHAIN_ID,
      config.CONTRACT_ADDRESS,
      config.BLOCKCHAIN_SIGNER_PRIVATE_KEY,
    ]
    if (blockchainSettings.some(Boolean) && blockchainSettings.some((value) => !value)) {
      context.addIssue({
        code: 'custom',
        path: ['RPC_URL'],
        message:
          'RPC_URL, CHAIN_ID, CONTRACT_ADDRESS, and BLOCKCHAIN_SIGNER_PRIVATE_KEY must be configured together.',
      })
    }
  })

const parsedEnvironment = environmentSchema.parse(process.env)

export const env = {
  ...parsedEnvironment,
  JWT_SECRET:
    parsedEnvironment.JWT_SECRET ?? randomBytes(32).toString('base64url'),
}
