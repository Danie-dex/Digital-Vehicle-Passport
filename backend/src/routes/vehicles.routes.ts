import { Router } from 'express'
import { prisma } from '../config/database.ts'
import { ApiError } from '../errors/api-error.ts'
import { requireAuthentication, requireRoles } from '../middleware/authentication.ts'
import { requireTrustedOrigin } from '../middleware/trusted-origin.ts'
import { validateRequest } from '../middleware/validate-request.ts'
import {
  createVehicleSchema,
  updateVehicleSchema,
  vehicleIdParamsSchema,
  vehicleListQuerySchema,
} from '../vehicles/vehicle.schemas.ts'

const router = Router()
const vehicleSelect = {
  id: true,
  vin: true,
  passportToken: true,
  make: true,
  model: true,
  modelYear: true,
  bodyType: true,
  color: true,
  registrationNumber: true,
  engineNumber: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  owners: {
    select: {
      userId: true,
      relationshipType: true,
      status: true,
      validFrom: true,
      validTo: true,
    },
    orderBy: { validFrom: 'desc' as const },
  },
} as const

router.post(
  '/',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('OWNER', 'ADMIN'),
  validateRequest({ body: createVehicleSchema }),
  async (request, response) => {
    const user = request.authUser
    if (!user) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
    }

    const input = createVehicleSchema.parse(request.body)
    const database = requireDatabase()

    try {
      const vehicle = await database.$transaction(async (transaction) => {
        const created = await transaction.vehicle.create({
          data: {
            vin: input.vin,
            make: input.make,
            model: input.model,
            ...(input.modelYear !== undefined ? { modelYear: input.modelYear } : {}),
            ...(input.bodyType !== undefined ? { bodyType: input.bodyType } : {}),
            ...(input.color !== undefined ? { color: input.color } : {}),
            ...(input.registrationNumber !== undefined
              ? { registrationNumber: input.registrationNumber }
              : {}),
            ...(input.engineNumber !== undefined
              ? { engineNumber: input.engineNumber }
              : {}),
            createdById: user.id,
            owners: {
              create: {
                userId: user.id,
                relationshipType: 'OWNER',
              },
            },
          },
          select: vehicleSelect,
        })
        await transaction.auditLog.create({
          data: {
            actorUserId: user.id,
            action: 'VEHICLE_REGISTERED',
            entityType: 'VEHICLE',
            entityId: created.id,
            metadata: { vin: created.vin },
          },
        })
        return created
      })

      response
        .status(201)
        .json({ success: true, data: { vehicle: serializePrivateVehicle(vehicle) } })
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(
          409,
          'DUPLICATE_VIN',
          'A vehicle with this VIN is already registered.',
        )
      }
      throw error
    }
  },
)

router.get(
  '/',
  requireAuthentication,
  validateRequest({ query: vehicleListQuerySchema }),
  async (request, response) => {
    const user = request.authUser
    if (!user) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
    }

    const { limit, cursor } = vehicleListQuerySchema.parse(request.query)
    const database = requireDatabase()
    const vehicles = await database.vehicle.findMany({
      ...(!user.roles.includes('ADMIN')
        ? {
            where: {
              owners: {
                some: {
                  userId: user.id,
                  status: 'ACTIVE',
                  validTo: null,
                },
              },
            },
          }
        : {}),
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        vin: true,
        make: true,
        model: true,
        modelYear: true,
        status: true,
        createdAt: true,
      },
    })

    const hasMore = vehicles.length > limit
    const page = hasMore ? vehicles.slice(0, limit) : vehicles
    response.json({
      success: true,
      data: {
        vehicles: page.map(serializeVehicleSummary),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      },
    })
  },
)

router.get(
  '/:vehicleId',
  requireAuthentication,
  validateRequest({ params: vehicleIdParamsSchema }),
  async (request, response) => {
    const { vehicleId } = vehicleIdParamsSchema.parse(request.params)
    const vehicle = await getAuthorizedVehicle(vehicleId, request.authUser)
    response.json({
      success: true,
      data: { vehicle: serializePrivateVehicle(vehicle) },
    })
  },
)

router.patch(
  '/:vehicleId',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('OWNER', 'ADMIN'),
  validateRequest({
    params: vehicleIdParamsSchema,
    body: updateVehicleSchema,
  }),
  async (request, response) => {
    const { vehicleId } = vehicleIdParamsSchema.parse(request.params)
    const changes = updateVehicleSchema.parse(request.body)
    const user = request.authUser
    if (!user) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
    }

    await getAuthorizedVehicle(vehicleId, user)
    const database = requireDatabase()
    const vehicle = await database.$transaction(async (transaction) => {
      const updated = await transaction.vehicle.update({
        where: { id: vehicleId },
        data: {
          ...(changes.make !== undefined ? { make: changes.make } : {}),
          ...(changes.model !== undefined ? { model: changes.model } : {}),
          ...(changes.modelYear !== undefined
            ? { modelYear: changes.modelYear }
            : {}),
          ...(changes.bodyType !== undefined ? { bodyType: changes.bodyType } : {}),
          ...(changes.color !== undefined ? { color: changes.color } : {}),
          ...(changes.registrationNumber !== undefined
            ? { registrationNumber: changes.registrationNumber }
            : {}),
          ...(changes.engineNumber !== undefined
            ? { engineNumber: changes.engineNumber }
            : {}),
        },
        select: vehicleSelect,
      })
      await transaction.auditLog.create({
        data: {
          actorUserId: user.id,
          action: 'VEHICLE_UPDATED',
          entityType: 'VEHICLE',
          entityId: vehicleId,
          metadata: { changedFields: Object.keys(changes) },
        },
      })
      return updated
    })

    response.json({
      success: true,
      data: { vehicle: serializePrivateVehicle(vehicle) },
    })
  },
)

export default router

async function getAuthorizedVehicle(
  vehicleId: string,
  user: Express.Request['authUser'],
) {
  if (!user) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
  }

  const database = requireDatabase()
  const vehicle = await database.vehicle.findUnique({
    where: { id: vehicleId },
    select: vehicleSelect,
  })
  if (!vehicle) {
    throw new ApiError(404, 'VEHICLE_NOT_FOUND', 'The vehicle was not found.')
  }
  if (
    !user.roles.includes('ADMIN') &&
    !vehicle.owners.some(
      (owner) =>
        owner.userId === user.id &&
        owner.status === 'ACTIVE' &&
        owner.validTo === null,
    )
  ) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this vehicle.')
  }
  return vehicle
}

function requireDatabase() {
  if (!prisma) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.')
  }
  return prisma
}

function isUniqueConstraintError(error: unknown): boolean {
  if (
    typeof error !== 'object' ||
    error === null ||
    !('code' in error)
  ) {
    return false
  }

  return error.code === 'P2002'
}

function serializePrivateVehicle(vehicle: {
  id: string
  vin: string
  passportToken: string
  make: string
  model: string
  modelYear: number | null
  bodyType: string | null
  color: string | null
  registrationNumber: string | null
  engineNumber: string | null
  status: string
  createdAt: Date
  updatedAt: Date
  owners: {
    userId: string
    relationshipType: string
    status: string
    validFrom: Date
    validTo: Date | null
  }[]
}) {
  return {
    ...vehicle,
    createdAt: vehicle.createdAt.toISOString(),
    updatedAt: vehicle.updatedAt.toISOString(),
    owners: vehicle.owners.map((owner) => ({
      ...owner,
      validFrom: owner.validFrom.toISOString(),
      validTo: owner.validTo?.toISOString() ?? null,
    })),
  }
}

function serializeVehicleSummary(vehicle: {
  id: string
  vin: string
  make: string
  model: string
  modelYear: number | null
  status: string
  createdAt: Date
}) {
  return { ...vehicle, createdAt: vehicle.createdAt.toISOString() }
}
