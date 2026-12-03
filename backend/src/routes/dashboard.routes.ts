import { Router } from 'express'
import { prisma } from '../config/database.ts'
import { ApiError } from '../errors/api-error.ts'
import { requireAuthentication } from '../middleware/authentication.ts'

const router = Router()

router.get('/statistics', requireAuthentication, async (request, response) => {
  const database = requireDatabase()
  const user = request.authUser
  if (!user) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
  }

  const isAdmin = user.roles.includes('ADMIN')
  const isReviewer = user.roles.includes('REVIEWER')
  const isContributor = user.roles.includes('CONTRIBUTOR')

  const vehicleWhere = isAdmin
    ? {}
    : {
        owners: {
          some: {
            userId: user.id,
            status: 'ACTIVE' as const,
            validTo: null,
          },
        },
      }

  const pendingEventWhere = isAdmin || isReviewer
    ? { status: 'PENDING_REVIEW' as const }
    : { status: 'PENDING_REVIEW' as const, submittedById: user.id }

  const visibleEventWhere = isAdmin || isReviewer
    ? {}
    : isContributor
      ? {
          OR: [
            { submittedById: user.id },
            {
              vehicle: {
                owners: {
                  some: {
                    userId: user.id,
                    status: 'ACTIVE' as const,
                    validTo: null,
                  },
                },
              },
            },
          ],
        }
      : {
          vehicle: {
            owners: {
              some: {
                userId: user.id,
                status: 'ACTIVE' as const,
                validTo: null,
              },
            },
          },
        }

  const [totalVehicles, pendingEvents, integrityChecks, mileageAlerts] =
    await Promise.all([
      database.vehicle.count({ where: vehicleWhere }),
      database.vehicleEvent.count({ where: pendingEventWhere }),
      database.blockchainAnchor.count({
        where: {
          status: 'CONFIRMED',
          event: visibleEventWhere,
        },
      }),
      database.eventAnomaly.count({
        where: {
          status: { in: ['OPEN', 'UNDER_REVIEW'] },
          event: visibleEventWhere,
        },
      }),
    ])

  response.json({
    success: true,
    data: {
      statistics: {
        totalVehicles,
        pendingEvents,
        integrityChecks,
        mileageAlerts,
      },
    },
  })
})

export default router

function requireDatabase() {
  if (!prisma) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.')
  }
  return prisma
}
