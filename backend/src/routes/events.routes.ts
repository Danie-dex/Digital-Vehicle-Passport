import { randomUUID } from 'node:crypto'
import multer, { MulterError } from 'multer'
import { Router } from 'express'
import type { Request, RequestHandler } from 'express'
import type { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../config/database.ts'
import { env } from '../config/env.ts'
import {
  CANONICAL_EVENT_SCHEMA_VERSION,
  hashCanonicalEvent,
} from '../events/canonical-event.ts'
import {
  anomalyParamsSchema,
  eventIdParamsSchema,
  eventListQuerySchema,
  eventSubmissionSchema,
  evidenceParamsSchema,
  resolveAnomalySchema,
  reviewEventSchema,
  reviewHistoryQuerySchema,
  reviewQueueQuerySchema,
  vehicleEventParamsSchema,
} from '../events/event.schemas.ts'
import { ApiError } from '../errors/api-error.ts'
import { requireAuthentication, requireRoles } from '../middleware/authentication.ts'
import { requireTrustedOrigin } from '../middleware/trusted-origin.ts'
import { validateRequest } from '../middleware/validate-request.ts'
import { createBlockchainService } from '../services/blockchain.service.ts'
import { createSupabaseStorageService, EvidenceValidationError } from '../services/supabase-storage.service.ts'

const router = Router()
const allowedEvidenceTypes = new Set(['application/pdf', 'image/jpeg', 'image/png'])
const evidenceParser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Math.min(env.SUPABASE_STORAGE_FILE_SIZE_LIMIT, 10 * 1024 * 1024),
    files: 5,
    fields: 1,
    fieldSize: 64 * 1024,
    parts: 6,
  },
  fileFilter: (_request, file, callback) => {
    if (!allowedEvidenceTypes.has(file.mimetype)) {
      callback(new ApiError(400, 'UNSUPPORTED_EVIDENCE_TYPE', 'Evidence must be a PDF, JPEG, or PNG file.'))
      return
    }
    callback(null, true)
  },
}).array('evidence', 5)

const parseEvidenceUpload: RequestHandler = (request, response, next) => {
  evidenceParser(request, response, (error) => {
    if (!error) {
      next()
      return
    }
    if (error instanceof MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE'
      next(
        new ApiError(
          tooLarge ? 413 : 400,
          tooLarge ? 'EVIDENCE_FILE_TOO_LARGE' : 'INVALID_EVIDENCE_UPLOAD',
          tooLarge
            ? 'An evidence file exceeds the allowed per-file size limit.'
            : 'The evidence upload exceeds the allowed file or field limits.',
        ),
      )
      return
    }
    next(error)
  })
}

const parseEventMultipart: RequestHandler = (request, _response, next) => {
  const event = request.body?.event
  if (typeof event !== 'string') {
    next(new ApiError(400, 'INVALID_EVENT_DATA', 'Provide event details with the evidence files.'))
    return
  }

  try {
    request.body = JSON.parse(event) as unknown
    next()
  } catch {
    next(new ApiError(400, 'INVALID_EVENT_DATA', 'Event details must contain valid JSON.'))
  }
}

const eventSelect = {
  id: true,
  vehicleId: true,
  eventType: true,
  eventDate: true,
  submittedAt: true,
  description: true,
  mileageKm: true,
  locationText: true,
  status: true,
  rejectionReason: true,
  supersedesEventId: true,
  canonicalHash: true,
  canonicalSchemaVersion: true,
  reviewedAt: true,
  vehicle: {
    select: { id: true, vin: true, make: true, model: true, modelYear: true },
  },
  submittedBy: { select: { id: true, fullName: true } },
  reviewedBy: { select: { id: true, fullName: true } },
  contributorProfile: { select: { organizationName: true } },
  evidenceFiles: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      originalFileName: true,
      mimeType: true,
      sizeBytes: true,
      checksum: true,
    },
  },
  anomalies: {
    where: { status: { in: ['OPEN', 'UNDER_REVIEW'] as const } },
    select: { id: true, anomalyType: true, severity: true, status: true },
  },
} satisfies Prisma.VehicleEventSelect

router.post(
  '/vehicles/:vehicleId/events',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('OWNER', 'CONTRIBUTOR', 'ADMIN'),
  validateRequest({ params: vehicleEventParamsSchema }),
  parseEvidenceUpload,
  parseEventMultipart,
  validateRequest({ body: eventSubmissionSchema }),
  async (request, response) => {
    const { vehicleId } = vehicleEventParamsSchema.parse(request.params)
    const result = await createEvent(request, { vehicleId })
    const event = await attachLatestAnchor(requireDatabase(), result)
    response.status(201).json({ success: true, data: { event: serializeEvent(event) } })
  },
)

router.post(
  '/events',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('OWNER', 'CONTRIBUTOR', 'ADMIN'),
  parseEvidenceUpload,
  parseEventMultipart,
  validateRequest({ body: eventSubmissionSchema }),
  async (request, response) => {
    const input = eventSubmissionSchema.parse(request.body)
    if (!input.vin) {
      throw new ApiError(400, 'VEHICLE_VIN_REQUIRED', 'Provide the vehicle VIN.')
    }
    const result = await createEvent(request, { vin: input.vin })
    const event = await attachLatestAnchor(requireDatabase(), result)
    response.status(201).json({ success: true, data: { event: serializeEvent(event) } })
  },
)

router.get(
  '/events/mine',
  requireAuthentication,
  validateRequest({ query: eventListQuerySchema }),
  async (request, response) => {
    const user = requireUser(request.authUser)
    const { limit, cursor } = eventListQuerySchema.parse(request.query)
    const database = requireDatabase()
    const events = await database.vehicleEvent.findMany({
      where: { submittedById: user.id },
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: eventSelect,
    })
    const hasMore = events.length > limit
    const page = hasMore ? events.slice(0, limit) : events
    response.json({
      success: true,
      data: {
        events: (await attachLatestAnchors(database, page)).map(serializeEvent),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      },
    })
  },
)

router.get(
  '/vehicles/:vehicleId/events',
  requireAuthentication,
  validateRequest({
    params: vehicleEventParamsSchema,
    query: eventListQuerySchema,
  }),
  async (request, response) => {
    const user = requireUser(request.authUser)
    const { vehicleId } = vehicleEventParamsSchema.parse(request.params)
    const { limit, cursor } = eventListQuerySchema.parse(request.query)
    const database = requireDatabase()
    const vehicle = await database.vehicle.findUnique({
      where: { id: vehicleId },
      select: {
        id: true,
        owners: {
          where: { userId: user.id, status: 'ACTIVE', validTo: null },
          select: { id: true },
        },
      },
    })
    if (!vehicle) {
      throw new ApiError(404, 'VEHICLE_NOT_FOUND', 'The vehicle was not found.')
    }

    const hasReviewAccess =
      user.roles.includes('ADMIN') || user.roles.includes('REVIEWER')
    const isOwner = vehicle.owners.length > 0
    if (!hasReviewAccess && !isOwner && !user.roles.includes('CONTRIBUTOR')) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to these vehicle events.')
    }

    const events = await database.vehicleEvent.findMany({
      where: {
        vehicleId,
        ...(!hasReviewAccess && !isOwner ? { submittedById: user.id } : {}),
      },
      orderBy: [{ eventDate: 'desc' }, { submittedAt: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: eventSelect,
    })
    const hasMore = events.length > limit
    const page = hasMore ? events.slice(0, limit) : events
    response.json({
      success: true,
      data: {
        events: (await attachLatestAnchors(database, page)).map(serializeEvent),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      },
    })
  },
)

router.get(
  '/events/review/history',
  requireAuthentication,
  requireRoles('REVIEWER', 'ADMIN'),
  validateRequest({ query: reviewHistoryQuerySchema }),
  async (request, response) => {
    const { limit, cursor, search, eventType, status } =
      reviewHistoryQuerySchema.parse(request.query)
    const database = requireDatabase()
    const normalizedSearch = search?.trim()
    const events = await database.vehicleEvent.findMany({
      where: {
        status: status
          ? status
          : {
              in: [
                'APPROVED',
                'REJECTED',
                'ANCHOR_PENDING',
                'ANCHORED',
                'ANCHOR_FAILED',
                'SUPERSEDED',
              ],
            },
        ...(eventType ? { eventType } : {}),
        ...(normalizedSearch
          ? {
              OR: [
                { description: { contains: normalizedSearch, mode: 'insensitive' } },
                { vehicle: { vin: { contains: normalizedSearch, mode: 'insensitive' } } },
                {
                  vehicle: {
                    make: { contains: normalizedSearch, mode: 'insensitive' },
                  },
                },
                {
                  vehicle: {
                    model: { contains: normalizedSearch, mode: 'insensitive' },
                  },
                },
                {
                  submittedBy: {
                    fullName: { contains: normalizedSearch, mode: 'insensitive' },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ reviewedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: eventSelect,
    })
    const hasMore = events.length > limit
    const page = hasMore ? events.slice(0, limit) : events
    response.json({
      success: true,
      data: {
        events: (await attachLatestAnchors(database, page)).map(serializeEvent),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      },
    })
  },
)

router.get(
  '/events/review',
  requireAuthentication,
  requireRoles('REVIEWER', 'ADMIN'),
  validateRequest({ query: reviewQueueQuerySchema }),
  async (request, response) => {
    const { limit, cursor, search, eventType } =
      reviewQueueQuerySchema.parse(request.query)
    const database = requireDatabase()
    const normalizedSearch = search?.trim()
    const events = await database.vehicleEvent.findMany({
      where: {
        status: 'PENDING_REVIEW',
        ...(eventType ? { eventType } : {}),
        ...(normalizedSearch
          ? {
              OR: [
                { description: { contains: normalizedSearch, mode: 'insensitive' } },
                { vehicle: { vin: { contains: normalizedSearch, mode: 'insensitive' } } },
                {
                  vehicle: {
                    make: { contains: normalizedSearch, mode: 'insensitive' },
                  },
                },
                {
                  vehicle: {
                    model: { contains: normalizedSearch, mode: 'insensitive' },
                  },
                },
                {
                  submittedBy: {
                    fullName: { contains: normalizedSearch, mode: 'insensitive' },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: eventSelect,
    })
    const hasMore = events.length > limit
    const page = hasMore ? events.slice(0, limit) : events
    response.json({
      success: true,
      data: {
        events: (await attachLatestAnchors(database, page)).map(serializeEvent),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      },
    })
  },
)

router.patch(
  '/events/:eventId/review',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('REVIEWER', 'ADMIN'),
  validateRequest({
    params: eventIdParamsSchema,
    body: reviewEventSchema,
  }),
  async (request, response) => {
    const user = requireUser(request.authUser)
    const { eventId } = eventIdParamsSchema.parse(request.params)
    const review = reviewEventSchema.parse(request.body)
    const database = requireDatabase()
    const result = await database.$transaction(async (transaction) => {
      const existing = await transaction.vehicleEvent.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          vehicleId: true,
          eventType: true,
          eventDate: true,
          mileageKm: true,
          description: true,
          locationText: true,
          submittedAt: true,
          contributorProfileId: true,
          status: true,
          submittedById: true,
          supersedesEventId: true,
          evidenceFiles: { select: { checksum: true } },
        },
      })
      if (!existing) {
        throw new ApiError(404, 'EVENT_NOT_FOUND', 'The event was not found.')
      }
      if (existing.status !== 'PENDING_REVIEW') {
        throw new ApiError(409, 'EVENT_ALREADY_REVIEWED', 'Only pending events can be reviewed.')
      }
      if (existing.submittedById === user.id) {
        throw new ApiError(409, 'CANNOT_REVIEW_OWN_EVENT', 'You cannot review your own event.')
      }

      const canonicalHash =
        review.status === 'APPROVED' ? hashCanonicalEvent(existing) : undefined
      const updated = await transaction.vehicleEvent.updateMany({
        where: { id: existing.id, status: 'PENDING_REVIEW' },
        data: {
          status: review.status,
          reviewedById: user.id,
          reviewedAt: new Date(),
          rejectionReason:
            review.status === 'REJECTED' ? review.rejectionReason ?? null : null,
          ...(canonicalHash
            ? {
                canonicalHash,
                canonicalSchemaVersion: CANONICAL_EVENT_SCHEMA_VERSION,
              }
            : {}),
        },
      })
      if (updated.count !== 1) {
        throw new ApiError(409, 'EVENT_ALREADY_REVIEWED', 'Only pending events can be reviewed.')
      }

      if (review.status === 'APPROVED' && existing.supersedesEventId) {
        const superseded = await transaction.vehicleEvent.updateMany({
          where: {
            id: existing.supersedesEventId,
            vehicleId: existing.vehicleId,
            status: { in: ['APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'] },
          },
          data: { status: 'SUPERSEDED' },
        })
        if (superseded.count !== 1) {
          throw new ApiError(
            409,
            'SUPERSEDED_EVENT_CHANGED',
            'The original event can no longer be corrected.',
          )
        }
      }

      let mileageAnomaly = false
      if (
        review.status === 'APPROVED' &&
        existing.eventType === 'MILEAGE' &&
        existing.mileageKm !== null
      ) {
        const otherEvent: Prisma.VehicleEventWhereInput = {
          vehicleId: existing.vehicleId,
          eventType: 'MILEAGE',
          mileageKm: { not: null },
          status: { in: ['APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'] },
          id: {
            not: existing.supersedesEventId ?? existing.id,
          },
        }
        const previous = await transaction.vehicleEvent.findFirst({
          where: { ...otherEvent, eventDate: { lte: existing.eventDate } },
          orderBy: [{ eventDate: 'desc' }, { submittedAt: 'desc' }],
          select: { mileageKm: true },
        })
        const next = await transaction.vehicleEvent.findFirst({
          where: { ...otherEvent, eventDate: { gte: existing.eventDate } },
          orderBy: [{ eventDate: 'asc' }, { submittedAt: 'asc' }],
          select: { mileageKm: true },
        })
        mileageAnomaly =
          (previous?.mileageKm !== null &&
            previous?.mileageKm !== undefined &&
            previous.mileageKm > existing.mileageKm) ||
          (next?.mileageKm !== null &&
            next?.mileageKm !== undefined &&
            next.mileageKm < existing.mileageKm)
        if (mileageAnomaly) {
          await transaction.eventAnomaly.create({
            data: {
              vehicleId: existing.vehicleId,
              eventId: existing.id,
              anomalyType: 'MILEAGE_ROLLBACK',
              severity: 'MEDIUM',
              status: 'OPEN',
            },
          })
        }
      }

      const event = await transaction.vehicleEvent.findUniqueOrThrow({
        where: { id: eventId },
        select: eventSelect,
      })
      await transaction.auditLog.create({
        data: {
          actorUserId: user.id,
          action: `VEHICLE_EVENT_${review.status}`,
          entityType: 'VEHICLE_EVENT',
          entityId: event.id,
          metadata: {
            eventType: event.eventType,
            vehicleId: event.vehicleId,
            ...(review.rejectionReason ? { rejectionReason: review.rejectionReason } : {}),
            ...(mileageAnomaly ? { mileageAnomaly: true } : {}),
            ...(event.supersedesEventId ? { supersedesEventId: event.supersedesEventId } : {}),
          },
        },
      })
      if (review.status === 'APPROVED' && existing.supersedesEventId) {
        await transaction.auditLog.create({
          data: {
            actorUserId: user.id,
            action: 'VEHICLE_EVENT_SUPERSEDED',
            entityType: 'VEHICLE_EVENT',
            entityId: existing.supersedesEventId,
            metadata: { replacementEventId: event.id },
          },
        })
      }
      return { event, mileageAnomaly }
    })

    const event = await attachLatestAnchor(database, result.event)
    response.json({
      success: true,
      data: {
        event: serializeEvent(event),
        mileageAnomaly: result.mileageAnomaly,
      },
    })
  },
)

router.post(
  '/events/:eventId/anchor',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('REVIEWER', 'ADMIN'),
  validateRequest({ params: eventIdParamsSchema }),
  async (request, response) => {
    const user = requireUser(request.authUser)
    const { eventId } = eventIdParamsSchema.parse(request.params)
    const database = requireDatabase()
    const blockchain = createBlockchainService()
    const chainId = env.CHAIN_ID
    const contractAddress = env.CONTRACT_ADDRESS
    if (!blockchain || chainId === undefined || !contractAddress) {
      throw new ApiError(
        503,
        'BLOCKCHAIN_UNAVAILABLE',
        'Blockchain anchoring is not configured on this server.',
      )
    }

    const pending = await database.$transaction(async (transaction) => {
      const event = await transaction.vehicleEvent.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          vehicleId: true,
          eventType: true,
          eventDate: true,
          submittedAt: true,
          description: true,
          mileageKm: true,
          locationText: true,
          contributorProfileId: true,
          supersedesEventId: true,
          canonicalHash: true,
          canonicalSchemaVersion: true,
          status: true,
          evidenceFiles: { select: { checksum: true } },
        },
      })
      if (!event) {
        throw new ApiError(404, 'EVENT_NOT_FOUND', 'The event was not found.')
      }
      if (event.status !== 'APPROVED' && event.status !== 'ANCHOR_FAILED') {
        throw new ApiError(
          409,
          'EVENT_NOT_READY_FOR_ANCHOR',
          'Only approved events or failed anchors can be submitted.',
        )
      }
      if (
        !event.canonicalHash ||
        event.canonicalSchemaVersion !== CANONICAL_EVENT_SCHEMA_VERSION
      ) {
        throw new ApiError(
          409,
          'CANONICAL_HASH_MISSING',
          'The event does not have a supported canonical hash.',
        )
      }
      if (hashCanonicalEvent(event) !== event.canonicalHash) {
        throw new ApiError(
          409,
          'CANONICAL_HASH_MISMATCH',
          'The event no longer matches its approved canonical hash.',
        )
      }

      const statusUpdate = await transaction.vehicleEvent.updateMany({
        where: { id: event.id, status: { in: ['APPROVED', 'ANCHOR_FAILED'] } },
        data: { status: 'ANCHOR_PENDING' },
      })
      if (statusUpdate.count !== 1) {
        throw new ApiError(
          409,
          'EVENT_NOT_READY_FOR_ANCHOR',
          'The event is already being anchored or has changed.',
        )
      }

      const latestAttempt = await transaction.blockchainAnchor.findFirst({
        where: { eventId: event.id },
        orderBy: { attempt: 'desc' },
        select: { attempt: true },
      })
      const anchor = await transaction.blockchainAnchor.create({
        data: {
          eventId: event.id,
          attempt: (latestAttempt?.attempt ?? 0) + 1,
          chainId: BigInt(chainId),
          contractAddress,
          recordHash: event.canonicalHash,
          status: 'PENDING',
        },
      })
      await transaction.auditLog.create({
        data: {
          actorUserId: user.id,
          action: 'VEHICLE_EVENT_ANCHOR_REQUESTED',
          entityType: 'VEHICLE_EVENT',
          entityId: event.id,
          metadata: { attempt: anchor.attempt, recordHash: event.canonicalHash },
        },
      })
      return { event, anchor, recordHash: event.canonicalHash }
    })

    let submission
    try {
      submission = await blockchain.submitAnchor(eventId, pending.recordHash)
    } catch {
      await failAnchor(database, pending.anchor.id, eventId, user.id)
      console.error('Blockchain rejected or could not accept an event anchor.')
      throw new ApiError(
        502,
        'BLOCKCHAIN_SUBMISSION_FAILED',
        'The event could not be submitted to the blockchain.',
      )
    }

    await database.blockchainAnchor.update({
      where: { id: pending.anchor.id },
      data: { transactionHash: submission.transactionHash, status: 'SUBMITTED' },
    })

    let confirmation
    try {
      confirmation = await submission.waitForConfirmation()
      if (confirmation.recordHash !== pending.recordHash) {
        throw new Error('The confirmed on-chain hash did not match the approved event.')
      }
    } catch {
      await failAnchor(database, pending.anchor.id, eventId, user.id, submission.transactionHash)
      console.error('Blockchain event anchor was not confirmed or did not match.')
      throw new ApiError(
        502,
        'BLOCKCHAIN_CONFIRMATION_FAILED',
        'The blockchain did not confirm the event anchor.',
      )
    }

    const confirmedAt = new Date()
    const result = await database.$transaction(async (transaction) => {
      await transaction.blockchainAnchor.update({
        where: { id: pending.anchor.id },
        data: {
          status: 'CONFIRMED',
          blockNumber: confirmation.blockNumber,
          confirmedAt,
        },
      })
      await transaction.vehicleEvent.updateMany({
        where: { id: eventId, status: 'ANCHOR_PENDING' },
        data: { status: 'ANCHORED' },
      })
      await transaction.auditLog.create({
        data: {
          actorUserId: user.id,
          action: 'VEHICLE_EVENT_ANCHORED',
          entityType: 'VEHICLE_EVENT',
          entityId: eventId,
          metadata: {
            transactionHash: submission.transactionHash,
            blockNumber: confirmation.blockNumber.toString(),
          },
        },
      })
      return transaction.vehicleEvent.findUniqueOrThrow({
        where: { id: eventId },
        select: eventSelect,
      })
    })

    const event = await attachLatestAnchor(database, result)
    response.json({ success: true, data: { event: serializeEvent(event) } })
  },
)

router.get(
  '/events/anchor',
  requireAuthentication,
  requireRoles('REVIEWER', 'ADMIN'),
  validateRequest({ query: eventListQuerySchema }),
  async (request, response) => {
    const { limit, cursor } = eventListQuerySchema.parse(request.query)
    const database = requireDatabase()
    const events = await database.vehicleEvent.findMany({
      where: { status: { in: ['APPROVED', 'ANCHOR_FAILED'] } },
      orderBy: [{ reviewedAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: eventSelect,
    })
    const hasMore = events.length > limit
    const page = hasMore ? events.slice(0, limit) : events
    response.json({
      success: true,
      data: {
        events: (await attachLatestAnchors(database, page)).map(serializeEvent),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      },
    })
  },
)

router.get(
  '/events/anomalies',
  requireAuthentication,
  requireRoles('REVIEWER', 'ADMIN'),
  validateRequest({ query: eventListQuerySchema }),
  async (request, response) => {
    const { limit, cursor } = eventListQuerySchema.parse(request.query)
    const database = requireDatabase()
    const anomalies = await database.eventAnomaly.findMany({
      where: { status: { in: ['OPEN', 'UNDER_REVIEW'] } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        anomalyType: true,
        severity: true,
        status: true,
        createdAt: true,
        event: {
          select: {
            id: true,
            eventDate: true,
            mileageKm: true,
            vehicle: { select: { id: true, vin: true, make: true, model: true } },
          },
        },
      },
    })
    const hasMore = anomalies.length > limit
    const page = hasMore ? anomalies.slice(0, limit) : anomalies
    response.json({
      success: true,
      data: {
        anomalies: page.map((anomaly) => ({
          ...anomaly,
          createdAt: anomaly.createdAt.toISOString(),
          event: {
            ...anomaly.event,
            eventDate: anomaly.event.eventDate.toISOString(),
          },
        })),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      },
    })
  },
)

router.patch(
  '/events/anomalies/:anomalyId',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('REVIEWER', 'ADMIN'),
  validateRequest({
    params: anomalyParamsSchema,
    body: resolveAnomalySchema,
  }),
  async (request, response) => {
    const user = requireUser(request.authUser)
    const { anomalyId } = anomalyParamsSchema.parse(request.params)
    const resolution = resolveAnomalySchema.parse(request.body)
    const database = requireDatabase()
    const anomaly = await database.$transaction(async (transaction) => {
      const existing = await transaction.eventAnomaly.findUnique({
        where: { id: anomalyId },
        select: { id: true, status: true, eventId: true },
      })
      if (!existing) {
        throw new ApiError(404, 'ANOMALY_NOT_FOUND', 'The mileage alert was not found.')
      }
      if (existing.status !== 'OPEN' && existing.status !== 'UNDER_REVIEW') {
        throw new ApiError(409, 'ANOMALY_ALREADY_RESOLVED', 'This mileage alert is already closed.')
      }
      const updated = await transaction.eventAnomaly.updateMany({
        where: { id: anomalyId, status: { in: ['OPEN', 'UNDER_REVIEW'] } },
        data: {
          status: resolution.status,
          resolutionNote: resolution.resolutionNote,
          resolvedById: user.id,
          resolvedAt: new Date(),
        },
      })
      if (updated.count !== 1) {
        throw new ApiError(409, 'ANOMALY_ALREADY_RESOLVED', 'This mileage alert is already closed.')
      }
      await transaction.auditLog.create({
        data: {
          actorUserId: user.id,
          action: `MILEAGE_ANOMALY_${resolution.status}`,
          entityType: 'EVENT_ANOMALY',
          entityId: existing.id,
          metadata: { eventId: existing.eventId, resolutionNote: resolution.resolutionNote },
        },
      })
      return transaction.eventAnomaly.findUniqueOrThrow({
        where: { id: anomalyId },
        select: {
          id: true,
          anomalyType: true,
          severity: true,
          status: true,
          resolutionNote: true,
          resolvedAt: true,
        },
      })
    })
    response.json({
      success: true,
      data: {
        anomaly: {
          ...anomaly,
          resolvedAt: anomaly.resolvedAt?.toISOString() ?? null,
        },
      },
    })
  },
)

router.get(
  '/events/:eventId/evidence/:evidenceId/download',
  requireAuthentication,
  validateRequest({ params: evidenceParamsSchema }),
  async (request, response) => {
    const user = requireUser(request.authUser)
    const { eventId, evidenceId } = evidenceParamsSchema.parse(request.params)
    const database = requireDatabase()
    const evidence = await database.evidenceFile.findFirst({
      where: { id: evidenceId, eventId },
      select: {
        objectKey: true,
        event: {
          select: {
            submittedById: true,
            vehicle: {
              select: {
                owners: {
                  where: { userId: user.id, status: 'ACTIVE', validTo: null },
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    })
    if (!evidence) {
      throw new ApiError(404, 'EVIDENCE_NOT_FOUND', 'The evidence file was not found.')
    }
    const canReview = user.roles.includes('ADMIN') || user.roles.includes('REVIEWER')
    const isOwner = evidence.event.vehicle.owners.length > 0
    if (!canReview && !isOwner && evidence.event.submittedById !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this evidence file.')
    }

    const storage = createSupabaseStorageService()
    if (!storage) {
      throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Private evidence storage is unavailable.')
    }
    try {
      const signedUrl = await storage.createSignedDownloadUrl(evidence.objectKey, 60)
      response.setHeader('Cache-Control', 'private, no-store')
      response.redirect(302, signedUrl)
    } catch {
      console.error('Could not create an authorized evidence download link.')
      throw new ApiError(502, 'EVIDENCE_DOWNLOAD_UNAVAILABLE', 'The evidence file is temporarily unavailable.')
    }
  },
)

export default router

async function createEvent(
  request: Request,
  vehicleReference: { vehicleId: string } | { vin: string },
) {
  const user = requireUser(request.authUser)
  const input = eventSubmissionSchema.parse(request.body)
  const files = Array.isArray(request.files) ? request.files : []
  if (files.length === 0) {
    throw new ApiError(400, 'EVIDENCE_REQUIRED', 'Attach at least one evidence file.')
  }
  const database = requireDatabase()
  const storage = createSupabaseStorageService()
  if (!storage) {
    throw new ApiError(503, 'STORAGE_UNAVAILABLE', 'Private evidence storage is unavailable.')
  }

  const vehicle = await database.vehicle.findFirst({
    where: 'vehicleId' in vehicleReference
      ? { id: vehicleReference.vehicleId }
      : { vin: vehicleReference.vin },
    select: {
      id: true,
      vin: true,
      status: true,
      owners: {
        where: { userId: user.id, status: 'ACTIVE', validTo: null },
        select: { id: true },
      },
    },
  })
  if (!vehicle) {
    throw new ApiError(404, 'VEHICLE_NOT_FOUND', 'The vehicle was not found.')
  }
  if (vehicle.status !== 'ACTIVE') {
    throw new ApiError(409, 'VEHICLE_INACTIVE', 'Events cannot be submitted for an inactive vehicle.')
  }

  const isAdministrator = user.roles.includes('ADMIN')
  const contributor = user.roles.includes('CONTRIBUTOR')
    ? await database.contributorProfile.findUnique({
        where: { userId: user.id },
        select: { id: true, applicationStatus: true, eventPermissions: true },
      })
    : null
  const hasContributorPermission =
    contributor?.applicationStatus === 'APPROVED' &&
    contributor.eventPermissions.includes(input.eventType)
  if (!isAdministrator && vehicle.owners.length === 0 && !hasContributorPermission) {
    throw new ApiError(403, 'EVENT_SUBMISSION_FORBIDDEN', 'You are not authorized to submit events for this vehicle or category.')
  }

  if (input.supersedesEventId) {
    const original = await database.vehicleEvent.findFirst({
      where: {
        id: input.supersedesEventId,
        vehicleId: vehicle.id,
        eventType: input.eventType,
        status: { in: ['APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'] },
        supersededBy: {
          none: {
            status: {
              in: ['PENDING_REVIEW', 'APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'],
            },
          },
        },
      },
      select: { id: true },
    })
    if (!original) {
      throw new ApiError(409, 'INVALID_CORRECTION_TARGET', 'The original event is not available for correction.')
    }
    const existingCorrection = await database.vehicleEvent.findFirst({
      where: {
        supersedesEventId: original.id,
        status: { in: ['PENDING_REVIEW', 'APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'] },
      },
      select: { id: true },
    })
    if (existingCorrection) {
      throw new ApiError(409, 'CORRECTION_ALREADY_EXISTS', 'A correction for this event is already in progress or approved.')
    }
  }

  const filesToUpload = files.map((file) => ({
    file,
    originalFileName: sanitizeFileName(file.originalname),
  }))
  const eventId = randomUUID()
  const uploaded: {
    objectKey: string
    checksum: string
    originalFileName: string
    mimeType: string
    sizeBytes: number
  }[] = []
  for (const { file, originalFileName } of filesToUpload) {
    try {
      const saved = await storage.uploadEvidence({
        eventId,
        contentType: file.mimetype,
        contents: file.buffer,
      })
      uploaded.push({
        ...saved,
        originalFileName,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      })
    } catch (error) {
      await cleanupEvidence(storage, uploaded)
      if (error instanceof EvidenceValidationError) {
        throw new ApiError(400, 'INVALID_EVIDENCE_FILE', error.message)
      }
      console.error('Could not upload vehicle event evidence.')
      throw new ApiError(502, 'EVIDENCE_UPLOAD_FAILED', 'An evidence file could not be saved.')
    }
  }

  try {
    return await database.$transaction(async (transaction) => {
      await transaction.vehicleEvent.create({
        data: {
          id: eventId,
          vehicleId: vehicle.id,
          eventType: input.eventType,
          eventDate: input.eventDate,
          submittedById: user.id,
          ...(hasContributorPermission && contributor
            ? { contributorProfileId: contributor.id }
            : {}),
          description: input.description,
          ...(input.mileageKm !== undefined ? { mileageKm: input.mileageKm } : {}),
          ...(input.locationText !== undefined ? { locationText: input.locationText } : {}),
          ...(input.supersedesEventId
            ? { supersedesEventId: input.supersedesEventId }
            : {}),
          status: 'PENDING_REVIEW',
        },
        select: { id: true },
      })
      await transaction.evidenceFile.createMany({
        data: uploaded.map((file) => ({
          eventId,
          storageProvider: 'SUPABASE',
          objectKey: file.objectKey,
          originalFileName: file.originalFileName,
          mimeType: file.mimeType,
          sizeBytes: BigInt(file.sizeBytes),
          checksum: file.checksum,
          uploadedById: user.id,
        })),
      })
      await transaction.auditLog.create({
        data: {
          actorUserId: user.id,
          action: 'VEHICLE_EVENT_SUBMITTED',
          entityType: 'VEHICLE_EVENT',
          entityId: eventId,
          metadata: {
            vehicleId: vehicle.id,
            eventType: input.eventType,
            evidenceCount: uploaded.length,
            ...(input.supersedesEventId
              ? { supersedesEventId: input.supersedesEventId }
              : {}),
          },
        },
      })
      return transaction.vehicleEvent.findUniqueOrThrow({
        where: { id: eventId },
        select: eventSelect,
      })
    })
  } catch (error) {
    await cleanupEvidence(storage, uploaded)
    throw error
  }
}

async function cleanupEvidence(
  storage: NonNullable<ReturnType<typeof createSupabaseStorageService>>,
  uploaded: { objectKey: string; checksum: string }[],
): Promise<void> {
  const failed: string[] = []
  for (const file of uploaded) {
    try {
      await storage.deleteEvidence(file.objectKey)
    } catch {
      failed.push(file.objectKey)
    }
  }
  if (failed.length > 0) {
    console.error(`Could not clean up ${failed.length} evidence object(s) after a failed event submission.`)
    throw new ApiError(
      502,
      'EVIDENCE_CLEANUP_FAILED',
      'The event could not be saved and uploaded evidence needs administrator cleanup.',
    )
  }
}

async function attachLatestAnchors<T extends { id: string }>(
  database: ReturnType<typeof requireDatabase>,
  events: T[],
): Promise<(T & { blockchainAnchors: AnchorMetadata[] })[]> {
  if (events.length === 0) {
    return []
  }
  const anchors = await database.blockchainAnchor.findMany({
    where: { eventId: { in: events.map(({ id }) => id) } },
    orderBy: [{ eventId: 'asc' }, { submittedAt: 'desc' }, { attempt: 'desc' }],
    select: {
      id: true,
      eventId: true,
      attempt: true,
      chainId: true,
      contractAddress: true,
      transactionHash: true,
      blockNumber: true,
      recordHash: true,
      status: true,
      submittedAt: true,
      confirmedAt: true,
    },
  })
  const latest = new Map<string, (typeof anchors)[number]>()
  for (const anchor of anchors) {
    if (!latest.has(anchor.eventId)) {
      latest.set(anchor.eventId, anchor)
    }
  }
  return events.map((event) => {
    const anchor = latest.get(event.id)
    return { ...event, blockchainAnchors: anchor ? [anchor] : [] }
  })
}

async function attachLatestAnchor<T extends { id: string }>(
  database: ReturnType<typeof requireDatabase>,
  event: T,
): Promise<T & { blockchainAnchors: AnchorMetadata[] }> {
  const [result] = await attachLatestAnchors(database, [event])
  if (!result) {
    throw new Error('The event anchor metadata could not be loaded.')
  }
  return result
}

async function failAnchor(
  database: ReturnType<typeof requireDatabase>,
  anchorId: string,
  eventId: string,
  actorUserId: string,
  transactionHash?: string,
): Promise<void> {
  await database.$transaction(async (transaction) => {
    await transaction.blockchainAnchor.updateMany({
      where: { id: anchorId, status: { in: ['PENDING', 'SUBMITTED'] } },
      data: {
        status: 'FAILED',
        failureReason: 'The transaction could not be confirmed or verified.',
        ...(transactionHash ? { transactionHash } : {}),
      },
    })
    await transaction.vehicleEvent.updateMany({
      where: { id: eventId, status: 'ANCHOR_PENDING' },
      data: { status: 'ANCHOR_FAILED' },
    })
    await transaction.auditLog.create({
      data: {
        actorUserId,
        action: 'VEHICLE_EVENT_ANCHOR_FAILED',
        entityType: 'VEHICLE_EVENT',
        entityId: eventId,
        metadata: { transactionHash: transactionHash ?? null },
      },
    })
  })
}

function sanitizeFileName(fileName: string): string {
  const normalized = fileName
    .normalize('NFC')
    .replace(/\\/g, '/')
    .split('/')
    .at(-1)
    ?.replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 255)
  if (!normalized) {
    throw new ApiError(400, 'INVALID_EVIDENCE_NAME', 'Evidence file names must not be empty.')
  }
  return normalized
}

function requireUser(user: Express.Request['authUser']) {
  if (!user) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
  }
  return user
}

function requireDatabase() {
  if (!prisma) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.')
  }
  return prisma
}

type AnchorMetadata = {
  id: string
  eventId: string
  attempt: number
  chainId: bigint
  contractAddress: string
  transactionHash: string | null
  blockNumber: bigint | null
  recordHash: string
  status: string
  submittedAt: Date
  confirmedAt: Date | null
}

function serializeEvent<
  T extends {
    eventDate: Date
    submittedAt: Date
    reviewedAt: Date | null
    evidenceFiles: { sizeBytes: bigint }[]
    blockchainAnchors: {
      chainId: bigint
      blockNumber: bigint | null
      submittedAt: Date
      confirmedAt: Date | null
    }[]
  },
>(event: T) {
  return {
    ...event,
    eventDate: event.eventDate.toISOString(),
    submittedAt: event.submittedAt.toISOString(),
    reviewedAt: event.reviewedAt?.toISOString() ?? null,
    blockchainAnchors: event.blockchainAnchors.map((anchor) => ({
      ...anchor,
      chainId: anchor.chainId.toString(),
      blockNumber: anchor.blockNumber?.toString() ?? null,
      submittedAt: anchor.submittedAt.toISOString(),
      confirmedAt: anchor.confirmedAt?.toISOString() ?? null,
    })),
    evidenceFiles: event.evidenceFiles.map((file) => ({
      ...file,
      sizeBytes: Number(file.sizeBytes),
    })),
  }
}
