import type { RequestHandler } from 'express'
import { env } from '../config/env.ts'
import { ApiError } from '../errors/api-error.ts'

export const requireTrustedOrigin: RequestHandler = (
  request,
  _response,
  next,
) => {
  const origin = request.get('origin')
  if (origin && origin !== env.FRONTEND_URL) {
    next(new ApiError(403, 'UNTRUSTED_ORIGIN', 'This request origin is not allowed.'))
    return
  }

  next()
}
