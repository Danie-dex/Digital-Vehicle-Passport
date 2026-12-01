import { Router } from 'express'
import type { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../config/database.ts'
import { ApiError } from '../errors/api-error.ts'
import { createApiRateLimiter } from '../middleware/rate-limit.ts'
import { validateRequest } from '../middleware/validate-request.ts'
import {
  passportTokenParamsSchema,
  publicVinParamsSchema,
} from '../vehicles/vehicle.schemas.ts'

const router = Router()
const verificationRateLimit = createApiRateLimiter({ limit: 30 })
const publicVehicleSelect = {
  vin: true,
  make: true,
  model: true,
  modelYear: true,
  bodyType: true,
  color: true,
  status: true,
  createdAt: true,
  events: {
    where: {
      status: { in: ['APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'] },
    },
    orderBy: [{ eventDate: 'desc' }, { submittedAt: 'desc' }],
    select: {
      eventType: true,
      eventDate: true,
      mileageKm: true,
      status: true,
    },
  },
} satisfies Prisma.VehicleSelect

router.get(
  '/vin/:vin',
  verificationRateLimit,
  validateRequest({ params: publicVinParamsSchema }),
  async (request, response) => {
    const { vin } = publicVinParamsSchema.parse(request.params)
    const database = requireDatabase()
    const vehicle = await database.vehicle.findFirst({
      where: { vin, status: 'ACTIVE' },
      select: publicVehicleSelect,
    })
    if (!vehicle) {
      throw new ApiError(404, 'VEHICLE_NOT_FOUND', 'No active passport was found for this VIN.')
    }

    response.json({ success: true, data: { vehicle: serializePublicVehicle(vehicle) } })
  },
)

router.get(
  '/passport/:token',
  verificationRateLimit,
  validateRequest({ params: passportTokenParamsSchema }),
  async (request, response) => {
    const { token } = passportTokenParamsSchema.parse(request.params)
    const database = requireDatabase()
    const vehicle = await database.vehicle.findFirst({
      where: { passportToken: token, status: 'ACTIVE' },
      select: publicVehicleSelect,
    })
    if (!vehicle) {
      throw new ApiError(404, 'VEHICLE_NOT_FOUND', 'No active passport was found for this link.')
    }

    response.json({ success: true, data: { vehicle: serializePublicVehicle(vehicle) } })
  },
)

export default router

function requireDatabase() {
  if (!prisma) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.')
  }
  return prisma
}

function serializePublicVehicle(vehicle: {
  vin: string
  make: string
  model: string
  modelYear: number | null
  bodyType: string | null
  color: string | null
  status: string
  createdAt: Date
  events: {
    eventType: string
    eventDate: Date
    mileageKm: number | null
    status: string
  }[]
}) {
  return {
    ...vehicle,
    createdAt: vehicle.createdAt.toISOString(),
    events: vehicle.events.map((event) => ({
      ...event,
      eventDate: event.eventDate.toISOString(),
    })),
  }
}
