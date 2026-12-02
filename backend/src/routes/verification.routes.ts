import { Router } from 'express'
import type { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../config/database.ts'
import { ApiError } from '../errors/api-error.ts'
import {
  CANONICAL_EVENT_SCHEMA_VERSION,
  hashCanonicalEvent,
} from '../events/canonical-event.ts'
import { createApiRateLimiter } from '../middleware/rate-limit.ts'
import { validateRequest } from '../middleware/validate-request.ts'
import { createBlockchainService } from '../services/blockchain.service.ts'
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
      id: true,
      vehicleId: true,
      submittedAt: true,
      description: true,
      locationText: true,
      contributorProfileId: true,
      supersedesEventId: true,
      canonicalHash: true,
      canonicalSchemaVersion: true,
      evidenceFiles: { select: { checksum: true } },
      blockchainAnchors: {
        where: { status: 'CONFIRMED' },
        orderBy: { submittedAt: 'desc' },
        take: 1,
        select: { recordHash: true },
      },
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

    response.json({
      success: true,
      data: { vehicle: await serializePublicVehicle(vehicle) },
    })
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

    response.json({
      success: true,
      data: { vehicle: await serializePublicVehicle(vehicle) },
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

async function serializePublicVehicle(vehicle: {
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
    id: string
    vehicleId: string
    submittedAt: Date
    description: string
    locationText: string | null
    contributorProfileId: string | null
    supersedesEventId: string | null
    canonicalHash: string | null
    canonicalSchemaVersion: number | null
    evidenceFiles: { checksum: string }[]
    blockchainAnchors: { recordHash: string }[]
  }[]
}) {
  const blockchain = createBlockchainService()
  return {
    ...vehicle,
    createdAt: vehicle.createdAt.toISOString(),
    events: await Promise.all(
      vehicle.events.map(async (event) => {
        let integrityStatus: 'MATCH' | 'MISMATCH' | 'NOT_ANCHORED' | 'UNAVAILABLE' =
          'NOT_ANCHORED'
        const anchor = event.blockchainAnchors[0]
        if (anchor) {
          if (
            !blockchain ||
            !event.canonicalHash ||
            event.canonicalSchemaVersion !== CANONICAL_EVENT_SCHEMA_VERSION
          ) {
            integrityStatus = 'UNAVAILABLE'
          } else {
            let calculatedHash: string
            try {
              calculatedHash = hashCanonicalEvent(event)
            } catch {
              integrityStatus = 'MISMATCH'
              return {
                eventType: event.eventType,
                eventDate: event.eventDate.toISOString(),
                mileageKm: event.mileageKm,
                status: event.status,
                integrityStatus,
              }
            }
            if (
              calculatedHash !== event.canonicalHash ||
              anchor.recordHash !== event.canonicalHash
            ) {
              integrityStatus = 'MISMATCH'
            } else {
              try {
                const onChainHash = await blockchain.getRecordHash(event.id)
                integrityStatus =
                  onChainHash === event.canonicalHash ? 'MATCH' : 'MISMATCH'
              } catch {
                console.error('Public blockchain verification is temporarily unavailable.')
                integrityStatus = 'UNAVAILABLE'
              }
            }
          }
        } else if (event.status === 'ANCHORED') {
          integrityStatus = 'UNAVAILABLE'
        }
        return {
          eventType: event.eventType,
          eventDate: event.eventDate.toISOString(),
          mileageKm: event.mileageKm,
          status: event.status,
          integrityStatus,
        }
      }),
    ),
  }
}
