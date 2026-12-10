import { Router } from 'express'
import { prisma } from '../config/database.ts'
import { ApiError } from '../errors/api-error.ts'
import { requireAuthentication, requireRoles } from '../middleware/authentication.ts'
import { requireTrustedOrigin } from '../middleware/trusted-origin.ts'
import { validateRequest } from '../middleware/validate-request.ts'
import {
  contributorApplicationIdSchema,
  contributorApplicationSchema,
  listApplicationsQuerySchema,
  reviewContributorSchema,
} from '../contributors/contributor.schemas.ts'

const router = Router()

router.get('/me', requireAuthentication, async (request, response) => {
  const user = request.authUser
  if (!user) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
  }

  const database = requireDatabase()
  const application = await database.contributorProfile.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      organizationName: true,
      contributorType: true,
      applicationStatus: true,
      eventPermissions: true,
      reviewedBy: { select: { id: true, fullName: true } },
      reviewedAt: true,
      rejectionReason: true,
      createdAt: true,
      updatedAt: true,
      decisionHistory: {
        orderBy: { decidedAt: 'desc' },
        select: {
          id: true,
          status: true,
          eventPermissions: true,
          decisionReason: true,
          decidedAt: true,
          decidedBy: { select: { id: true, fullName: true } },
        },
      },
    },
  })

  response.json({
    success: true,
    data: { application: application ? serializeApplication(application) : null },
  })
})

router.post(
  '/applications',
  requireTrustedOrigin,
  requireAuthentication,
  validateRequest({ body: contributorApplicationSchema }),
  async (request, response) => {
    const user = request.authUser
    if (!user) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
    }

    const input = contributorApplicationSchema.parse(request.body)
    const database = requireDatabase()
    const existing = await database.contributorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, applicationStatus: true },
    })

    if (existing && existing.applicationStatus !== 'REJECTED') {
      throw new ApiError(
        409,
        'APPLICATION_ALREADY_EXISTS',
        'An application already exists for this account.',
      )
    }

    let application
    try {
      application = await database.$transaction(async (transaction) => {
        const savedApplication = existing
          ? await transaction.contributorProfile.update({
            where: { id: existing.id },
            data: {
              ...input,
              applicationStatus: 'PENDING',
              eventPermissions: [],
              approvedById: null,
              approvedAt: null,
              reviewedById: null,
              reviewedAt: null,
              rejectionReason: null,
            },
            select: {
              id: true,
              organizationName: true,
              contributorType: true,
              applicationStatus: true,
              eventPermissions: true,
              createdAt: true,
              updatedAt: true,
            },
          })
          : await transaction.contributorProfile.create({
            data: { ...input, userId: user.id },
            select: {
              id: true,
              organizationName: true,
              contributorType: true,
              applicationStatus: true,
              eventPermissions: true,
              createdAt: true,
              updatedAt: true,
            },
          })

        await transaction.auditLog.create({
          data: {
            actorUserId: user.id,
            action: existing
              ? 'CONTRIBUTOR_APPLICATION_RESUBMITTED'
              : 'CONTRIBUTOR_APPLICATION_SUBMITTED',
            entityType: 'CONTRIBUTOR_APPLICATION',
            entityId: savedApplication.id,
            metadata: {
              organizationName: input.organizationName,
              contributorType: input.contributorType,
            },
          },
        })
        return savedApplication
      })
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(
          409,
          'APPLICATION_ALREADY_EXISTS',
          'An application already exists for this account.',
        )
      }
      throw error
    }

    response
      .status(existing ? 200 : 201)
      .json({ success: true, data: { application: serializeApplication(application) } })
  },
)

router.get(
  '/applications',
  requireAuthentication,
  requireRoles('ADMIN'),
  validateRequest({ query: listApplicationsQuerySchema }),
  async (request, response) => {
    const { page, limit, search, status } = listApplicationsQuerySchema.parse(
      request.query,
    )
    const database = requireDatabase()
    const normalizedSearch = search?.trim()
    const where = {
      ...(status ? { applicationStatus: status } : {}),
      ...(normalizedSearch
        ? {
            OR: [
              {
                organizationName: {
                  contains: normalizedSearch,
                  mode: 'insensitive' as const,
                },
              },
              {
                user: {
                  OR: [
                    {
                      fullName: {
                        contains: normalizedSearch,
                        mode: 'insensitive' as const,
                      },
                    },
                    {
                      email: {
                        contains: normalizedSearch,
                        mode: 'insensitive' as const,
                      },
                    },
                  ],
                },
              },
            ],
          }
        : {}),
    }
    const skip = (page - 1) * limit
    const [applications, total] = await Promise.all([
      database.contributorProfile.findMany({
        where,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip,
        take: limit,
        select: {
          id: true,
          organizationName: true,
          contributorType: true,
          applicationStatus: true,
          eventPermissions: true,
          reviewedBy: { select: { id: true, fullName: true } },
          reviewedAt: true,
          rejectionReason: true,
          createdAt: true,
          updatedAt: true,
          user: {
            select: { id: true, fullName: true, email: true, isActive: true },
          },
          decisionHistory: {
            orderBy: { decidedAt: 'desc' },
            select: {
              id: true,
              status: true,
              eventPermissions: true,
              decisionReason: true,
              decidedAt: true,
              decidedBy: { select: { id: true, fullName: true } },
            },
          },
        },
      }),
      database.contributorProfile.count({ where }),
    ])

    const statusPriority = {
      PENDING: 0,
      APPROVED: 1,
      SUSPENDED: 2,
      REJECTED: 3,
    } as const
    response.json({
      success: true,
      data: {
        applications: applications
          .sort(
            (left, right) =>
              statusPriority[left.applicationStatus] -
                statusPriority[right.applicationStatus] ||
              left.createdAt.getTime() - right.createdAt.getTime(),
          )
          .map(serializeAdminApplication),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    })
  },
)

router.patch(
  '/applications/:applicationId',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('ADMIN'),
  validateRequest({
    params: contributorApplicationIdSchema,
    body: reviewContributorSchema,
  }),
  async (request, response) => {
    const { applicationId } = contributorApplicationIdSchema.parse(request.params)
    const review = reviewContributorSchema.parse(request.body)
    const actor = request.authUser
    if (!actor) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
    }

    const database = requireDatabase()
    const application = await database.$transaction(async (transaction) => {
      const existing = await transaction.contributorProfile.findUnique({
        where: { id: applicationId },
        select: {
          id: true,
          userId: true,
          applicationStatus: true,
          eventPermissions: true,
          reviewedById: true,
          reviewedAt: true,
          rejectionReason: true,
        },
      })

      if (!existing) {
        throw new ApiError(404, 'APPLICATION_NOT_FOUND', 'The application was not found.')
      }
      if (existing.userId === actor.id) {
        throw new ApiError(
          409,
          'CANNOT_REVIEW_OWN_APPLICATION',
          'You cannot review your own contributor application.',
        )
      }
      if (!isAllowedTransition(existing.applicationStatus, review.status)) {
        throw new ApiError(
          409,
          'INVALID_APPLICATION_TRANSITION',
          `Cannot change an application from ${existing.applicationStatus} to ${review.status}.`,
        )
      }

      if (
        review.status === 'APPROVED' &&
        !review.eventPermissions?.length &&
        !existing.eventPermissions.length
      ) {
        throw new ApiError(
          400,
          'EVENT_PERMISSION_REQUIRED',
          'Select at least one permitted event category when approving.',
        )
      }

      const eventPermissions =
        review.status === 'APPROVED'
          ? review.eventPermissions ?? existing.eventPermissions
          : existing.eventPermissions

      const updated = await transaction.contributorProfile.update({
        where: { id: existing.id },
        data: {
          applicationStatus: review.status,
          eventPermissions:
            review.status === 'REJECTED'
              ? []
              : review.eventPermissions ?? eventPermissions,
          approvedById: review.status === 'APPROVED' ? actor.id : null,
          approvedAt: review.status === 'APPROVED' ? new Date() : null,
          reviewedById: actor.id,
          reviewedAt: new Date(),
          rejectionReason:
            review.status === 'REJECTED' ? review.reviewNote?.trim() ?? null : null,
        },
        select: {
          id: true,
          userId: true,
          organizationName: true,
          contributorType: true,
          applicationStatus: true,
          eventPermissions: true,
          reviewedBy: { select: { id: true, fullName: true } },
          reviewedAt: true,
          rejectionReason: true,
          createdAt: true,
          updatedAt: true,
          user: {
            select: { id: true, fullName: true, email: true, isActive: true },
          },
          decisionHistory: {
            orderBy: { decidedAt: 'desc' },
            select: {
              id: true,
              status: true,
              eventPermissions: true,
              decisionReason: true,
              decidedAt: true,
              decidedBy: { select: { id: true, fullName: true } },
            },
          },
        },
      })

      const contributorRole = await transaction.role.findUnique({
        where: { name: 'CONTRIBUTOR' },
        select: { id: true },
      })
      if (!contributorRole) {
        throw new ApiError(
          503,
          'SYSTEM_ROLES_NOT_SEEDED',
          'System roles are not initialized.',
        )
      }

      if (review.status === 'APPROVED') {
        await transaction.userRole.upsert({
          where: {
            userId_roleId: { userId: existing.userId, roleId: contributorRole.id },
          },
          create: { userId: existing.userId, roleId: contributorRole.id },
          update: {},
        })
      } else if (review.status === 'SUSPENDED') {
        await transaction.userRole.deleteMany({
          where: { userId: existing.userId, roleId: contributorRole.id },
        })
      }

      await transaction.contributorApplicationDecision.create({
        data: {
          applicationId: existing.id,
          status: review.status,
          eventPermissions: updated.eventPermissions,
          decisionReason: review.reviewNote?.trim() ?? null,
          decidedById: actor.id,
        },
      })

      await transaction.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: `CONTRIBUTOR_${review.status}`,
          entityType: 'CONTRIBUTOR_APPLICATION',
          entityId: existing.id,
          metadata: {
            previousStatus: existing.applicationStatus,
            status: review.status,
            eventPermissions: updated.eventPermissions,
            ...(review.reviewNote ? { reviewNote: review.reviewNote } : {}),
            decisionReason: review.reviewNote?.trim() ?? null,
          },
        },
      })
      return updated
    })

    response.json({
      success: true,
      data: { application: serializeAdminApplication(application) },
    })
  },
)

export default router

function requireDatabase() {
  if (!prisma) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.')
  }
  return prisma
}

function isAllowedTransition(
  current: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED',
  next: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
): boolean {
  if (current === 'PENDING') {
    return next === 'APPROVED' || next === 'REJECTED'
  }
  if (current === 'APPROVED') {
    return next === 'APPROVED' || next === 'SUSPENDED'
  }
  return current === 'SUSPENDED' && next === 'APPROVED'
}

function serializeApplication<
  T extends {
    createdAt: Date
    updatedAt: Date
    reviewedAt?: Date | null
    decisionHistory?: { decidedAt: Date }[]
  },
>(application: T) {
  return {
    ...application,
    createdAt: application.createdAt.toISOString(),
    updatedAt: application.updatedAt.toISOString(),
    ...(application.reviewedAt
      ? { reviewedAt: application.reviewedAt.toISOString() }
      : {}),
    ...(application.decisionHistory
      ? {
          decisionHistory: application.decisionHistory.map((decision) => ({
            ...decision,
            decidedAt: decision.decidedAt.toISOString(),
          })),
        }
      : {}),
  }
}

function serializeAdminApplication<
  T extends {
    createdAt: Date
    updatedAt: Date
    user: { id: string; fullName: string; email: string; isActive: boolean }
  },
>(application: T) {
  return serializeApplication(application)
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  )
}
