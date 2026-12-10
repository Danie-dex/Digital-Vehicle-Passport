import { Router } from 'express'
import { z } from 'zod'
import type { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../config/database.ts'
import { ApiError } from '../errors/api-error.ts'
import { requireAuthentication, requireRoles } from '../middleware/authentication.ts'
import { requireTrustedOrigin } from '../middleware/trusted-origin.ts'
import { validateRequest } from '../middleware/validate-request.ts'

const router = Router()

router.get(
  '/overview',
  requireAuthentication,
  requireRoles('ADMIN'),
  async (_request, response) => {
    const database = requireDatabase()
    const [
      totalUsers,
      totalVehicles,
      pendingContributorApplications,
      approvedContributorApplications,
      pendingSubmissions,
      approvedSubmissions,
      rejectedSubmissions,
    ] = await Promise.all([
      database.user.count(),
      database.vehicle.count(),
      database.contributorProfile.count({
        where: { applicationStatus: 'PENDING' },
      }),
      database.contributorProfile.count({
        where: { applicationStatus: 'APPROVED' },
      }),
      database.vehicleEvent.count({
        where: { status: 'PENDING_REVIEW' },
      }),
      database.vehicleEvent.count({
        where: {
          status: {
            in: ['APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'],
          },
        },
      }),
      database.vehicleEvent.count({
        where: { status: 'REJECTED' },
      }),
    ])

    response.json({
      success: true,
      data: {
        overview: {
          totalUsers,
          totalVehicles,
          pendingContributorApplications,
          approvedContributorApplications,
          pendingSubmissions,
          approvedSubmissions,
          rejectedSubmissions,
        },
      },
    })
  },
)

const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  role: z.enum(['OWNER', 'CONTRIBUTOR', 'REVIEWER', 'ADMIN']).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
})

const auditListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(200).optional(),
  action: z.string().trim().max(120).optional(),
  actorId: z.uuid().optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
})

const adminUserSelect = {
  id: true,
  fullName: true,
  email: true,
  isActive: true,
  createdAt: true,
  userRoles: { select: { role: { select: { name: true } } } },
  contributorProfile: {
    select: {
      organizationName: true,
      contributorType: true,
      applicationStatus: true,
      eventPermissions: true,
    },
  },
} satisfies Prisma.UserSelect

router.get(
  '/users',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('ADMIN'),
  validateRequest({ query: userListQuerySchema }),
  async (request, response) => {
    const database = requireDatabase()
    const { page, limit, search, role, status } = userListQuerySchema.parse(request.query)
    const skip = (page - 1) * limit
    const normalizedSearch = search?.trim()

    const where: Prisma.UserWhereInput = {
      ...(status ? { isActive: status === 'ACTIVE' } : {}),
      ...(role
        ? {
            userRoles: {
              some: { role: { name: role } },
            },
          }
        : {}),
      ...(normalizedSearch
        ? {
            OR: [
              { fullName: { contains: normalizedSearch, mode: 'insensitive' as const } },
              { email: { contains: normalizedSearch, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const [users, total] = await Promise.all([
      database.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: adminUserSelect,
      }),
      database.user.count({ where }),
    ])

    response.json({
      success: true,
      data: {
        users: users.map((user) => ({
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          isActive: user.isActive,
          createdAt: user.createdAt.toISOString(),
          roles: user.userRoles.map(({ role: assignedRole }) => assignedRole.name),
          contributor: user.contributorProfile
            ? {
                organizationName: user.contributorProfile.organizationName,
                contributorType: user.contributorProfile.contributorType,
                applicationStatus: user.contributorProfile.applicationStatus,
                eventPermissions: user.contributorProfile.eventPermissions,
              }
            : null,
        })),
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

router.get(
  '/audit',
  requireAuthentication,
  requireRoles('ADMIN'),
  validateRequest({ query: auditListQuerySchema }),
  async (request, response) => {
    const database = requireDatabase()
    const { page, limit, search, action, actorId, from, to } =
      auditListQuerySchema.parse(request.query)
    const skip = (page - 1) * limit

    const fromDate = from ? new Date(from) : undefined
    const toDate = to ? new Date(to) : undefined
    if ((fromDate && Number.isNaN(fromDate.getTime())) || (toDate && Number.isNaN(toDate.getTime()))) {
      throw new ApiError(400, 'INVALID_DATE_RANGE', 'Provide valid date values.')
    }

    const where = {
      ...(action ? { action } : {}),
      ...(actorId ? { actorUserId: actorId } : {}),
      ...((fromDate || toDate)
        ? {
            createdAt: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { action: { contains: search, mode: 'insensitive' as const } },
              { entityType: { contains: search, mode: 'insensitive' as const } },
              { entityId: { contains: search, mode: 'insensitive' as const } },
              {
                actor: {
                  OR: [
                    { fullName: { contains: search, mode: 'insensitive' as const } },
                    { email: { contains: search, mode: 'insensitive' as const } },
                  ],
                },
              },
            ],
          }
        : {}),
    }

    const [records, total] = await Promise.all([
      database.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          metadata: true,
          createdAt: true,
          actor: { select: { id: true, fullName: true, email: true } },
        },
      }),
      database.auditLog.count({ where }),
    ])

    response.json({
      success: true,
      data: {
        records: records.map((record) => ({
          id: record.id,
          action: record.action,
          entityType: record.entityType,
          entityId: record.entityId,
          status: readAuditStatus(record.metadata),
          metadata: sanitizeAuditMetadata(record.metadata),
          createdAt: record.createdAt.toISOString(),
          actor: record.actor
            ? { id: record.actor.id, fullName: record.actor.fullName }
            : null,
        })),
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

export default router

function requireDatabase() {
  if (!prisma) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.')
  }
  return prisma
}

function readAuditStatus(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null
  const value = metadata as Record<string, unknown>
  for (const key of ['status', 'result', 'outcome', 'isActive']) {
    if (typeof value[key] === 'string') return value[key] as string
    if (typeof value[key] === 'boolean') return value[key] ? 'ACTIVE' : 'INACTIVE'
  }
  return null
}

function sanitizeAuditMetadata(metadata: unknown): Record<string, unknown> | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null
  const sensitivePattern = /(password|passwd|token|secret|private.?key|credential|authorization)/i
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(metadata as Record<string, unknown>)) {
    if (!sensitivePattern.test(key)) result[key] = value
  }
  return result
}
