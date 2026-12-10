import { z } from 'zod'
import { vinSchema } from '../vehicles/vehicle.schemas.ts'

export const eventTypes = [
  'MAINTENANCE',
  'MILEAGE',
  'INSPECTION',
  'OWNERSHIP_STATUS',
] as const

const eventDateSchema = z
  .iso.date()
  .transform((value) => new Date(`${value}T00:00:00.000Z`))
  .refine((value) => value.getTime() <= Date.now(), 'Event date cannot be in the future.')

export const eventSubmissionSchema = z
  .object({
    vin: vinSchema.optional(),
    eventType: z.enum(eventTypes),
    eventDate: eventDateSchema,
    description: z.string().trim().min(10).max(5000),
    mileageKm: z.number().int().min(0).max(2_000_000).optional(),
    locationText: z.string().trim().min(1).max(240).optional(),
    supersedesEventId: z.uuid().optional(),
  })
  .strict()
  .superRefine((event, context) => {
    if (event.eventType === 'MILEAGE' && event.mileageKm === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['mileageKm'],
        message: 'A mileage reading is required for mileage events.',
      })
    }
  })

export const eventIdParamsSchema = z.object({ eventId: z.uuid() })
export const vehicleEventParamsSchema = z.object({ vehicleId: z.uuid() })
export const evidenceParamsSchema = z.object({
  eventId: z.uuid(),
  evidenceId: z.uuid(),
})
export const anomalyParamsSchema = z.object({ anomalyId: z.uuid() })

export const eventListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
})

export const reviewQueueQuerySchema = eventListQuerySchema.extend({
  search: z.string().trim().max(200).optional(),
  eventType: z.enum(eventTypes).optional(),
})

export const reviewHistoryQuerySchema = reviewQueueQuerySchema.extend({
  status: z
    .enum([
      'APPROVED',
      'REJECTED',
      'ANCHOR_PENDING',
      'ANCHORED',
      'ANCHOR_FAILED',
      'SUPERSEDED',
    ])
    .optional(),
})

export const reviewEventSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED']),
    rejectionReason: z.string().trim().min(5).max(2000).optional(),
  })
  .strict()
  .superRefine((review, context) => {
    if (review.status === 'REJECTED' && !review.rejectionReason) {
      context.addIssue({
        code: 'custom',
        path: ['rejectionReason'],
        message: 'A reason is required when rejecting an event.',
      })
    }
  })

export const resolveAnomalySchema = z
  .object({
    status: z.enum(['RESOLVED', 'DISMISSED']),
    resolutionNote: z.string().trim().min(5).max(2000),
  })
  .strict()
