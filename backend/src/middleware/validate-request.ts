import type { RequestHandler } from 'express'
import { z } from 'zod'
import { ApiError } from '../errors/api-error.ts'

type RequestPart = 'body' | 'params' | 'query'

type RequestSchemas = Partial<Record<RequestPart, z.ZodType>>

export function validateRequest(
  schemas: RequestSchemas,
): RequestHandler {
  return (request, response, next) => {
    const requestParts = {
      body: request.body,
      params: request.params,
      query: request.query,
    }
    const validated: Partial<Record<RequestPart, unknown>> = {}
    const details: { path: string; message: string }[] = []

    for (const part of Object.keys(schemas) as RequestPart[]) {
      const schema = schemas[part]
      if (!schema) {
        continue
      }

      const result = schema.safeParse(requestParts[part])
      if (result.success) {
        validated[part] = result.data
        continue
      }

      details.push(
        ...result.error.issues.map((issue) => ({
          path: `${part}.${issue.path.map(String).join('.')}`,
          message: issue.message,
        })),
      )
    }

    if (details.length > 0) {
      next(
        new ApiError(
          400,
          'VALIDATION_ERROR',
          'The submitted data is invalid.',
          details,
        ),
      )
      return
    }

    response.locals.validated = validated
    next()
  }
}
