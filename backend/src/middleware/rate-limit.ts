import { rateLimit } from 'express-rate-limit'
import { env } from '../config/env.ts'

export function createApiRateLimiter(
  overrides: { limit?: number; windowMs?: number } = {},
) {
  return rateLimit({
    windowMs: overrides.windowMs ?? env.RATE_LIMIT_WINDOW_MS,
    limit: overrides.limit ?? env.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_request, response) => {
      response.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
        },
      })
    },
  })
}
