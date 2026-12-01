import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ApiError } from '../errors/api-error.ts'

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new ApiError(404, 'NOT_FOUND', 'The requested API route was not found.'))
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error)
    return
  }

  if (error instanceof ApiError) {
    response.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    })
    return
  }

  if (isBodyParserError(error, 'entity.parse.failed')) {
    response.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'The request body must contain valid JSON.',
      },
    })
    return
  }

  if (isBodyParserError(error, 'entity.too.large')) {
    response.status(413).json({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'The request body exceeds the allowed size.',
      },
    })
    return
  }

  const errorName = error instanceof Error ? error.name : 'UnknownError'
  console.error(`Unhandled API error (${errorName}).`)

  response.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  })
}

function isBodyParserError(
  error: unknown,
  expectedType: string,
): error is { type: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === expectedType
  )
}
