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
  status: z.enum(contributorStatuses).optional(),
})

export const reviewContributorSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED']),
    eventPermissions: z.array(z.enum(contributorEventTypes)).max(4).optional(),
    reviewNote: z.string().trim().max(500).optional(),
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
