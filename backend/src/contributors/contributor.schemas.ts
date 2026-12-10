import { z } from 'zod'

export const contributorTypes = [
  'SERVICE_CENTER',
  'INSPECTION_AGENCY',
  'OTHER',
] as const

export const contributorStatuses = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
] as const

export const contributorEventTypes = [
  'MAINTENANCE',
  'MILEAGE',
  'INSPECTION',
  'OWNERSHIP_STATUS',
] as const

export const contributorApplicationSchema = z.object({
  organizationName: z.string().trim().min(2).max(200),
  contributorType: z.enum(contributorTypes),
})

export const contributorApplicationIdSchema = z.object({
  applicationId: z.uuid(),
})

export const listApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  status: z.enum(contributorStatuses).optional(),
})

export const reviewContributorSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']),
    eventPermissions: z.array(z.enum(contributorEventTypes)).max(4).optional(),
    reviewNote: z.string().trim().min(5).max(500).optional(),
  })
  .refine(
    (review) =>
      review.status !== 'APPROVED' ||
      review.eventPermissions === undefined ||
      review.eventPermissions.length > 0,
    {
      message: 'Select at least one permitted event category when approving.',
      path: ['eventPermissions'],
    },
  )
  .superRefine((review, context) => {
    if (review.status === 'REJECTED' && !review.reviewNote) {
      context.addIssue({
        code: 'custom',
        path: ['reviewNote'],
        message: 'A reason is required when declining an application.',
      })
    }
  })
