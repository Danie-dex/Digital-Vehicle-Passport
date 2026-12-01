import { randomUUID } from 'node:crypto'
import multer, { MulterError } from 'multer'
import { Router } from 'express'
import type { Request, RequestHandler } from 'express'
import type { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../config/database.ts'
import { env } from '../config/env.ts'
import {
  anomalyParamsSchema,
  eventIdParamsSchema,
  eventListQuerySchema,
  eventSubmissionSchema,
  evidenceParamsSchema,
  resolveAnomalySchema,
  reviewEventSchema,
  vehicleEventParamsSchema,
} from '../events/event.schemas.ts'
import { ApiError } from '../errors/api-error.ts'
import { requireAuthentication, requireRoles } from '../middleware/authentication.ts'
import { requireTrustedOrigin } from '../middleware/trusted-origin.ts'
import { validateRequest } from '../middleware/validate-request.ts'
import { createSupabaseStorageService, EvidenceValidationError } from '../services/supabase-storage.service.ts'

const router = Router()
const allowedEvidenceTypes = new Set(['application/pdf', 'image/jpeg', 'image/png'])
const evidenceParser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.SUPABASE_STORAGE_FILE_SIZE_LIMIT,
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
            ? 'An evidence file exceeds the configured size limit.'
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
    response.status(201).json({ success: true, data: { event: serializeEvent(result) } })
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
    response.status(201).json({ success: true, data: { event: serializeEvent(result) } })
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
        events: page.map(serializeEvent),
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
        events: page.map(serializeEvent),
        nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
      },
    })
  },
)

router.get(
  '/events/review',
  requireAuthentication,
  requireRoles('REVIEWER', 'ADMIN'),
  validateRequest({ query: eventListQuerySchema }),
  async (request, response) => {
    const { limit, cursor } = eventListQuerySchema.parse(request.query)
    const database = requireDatabase()
    const events = await database.vehicleEvent.findMany({
      where: { status: 'PENDING_REVIEW' },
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
        events: page.map(serializeEvent),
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
          status: true,
          submittedById: true,
          supersedesEventId: true,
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

      const updated = await transaction.vehicleEvent.updateMany({
        where: { id: existing.id, status: 'PENDING_REVIEW' },
        data: {
          status: review.status,
          reviewedById: user.id,
          reviewedAt: new Date(),
          rejectionReason:
            review.status === 'REJECTED' ? review.rejectionReason ?? null : null,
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

    response.json({
      success: true,
      data: {
        event: serializeEvent(result.event),
        mileageAnomaly: result.mileageAnomaly,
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
        supersededBy: { none: {} },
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
      const event = await transaction.vehicleEvent.create({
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
          evidenceFiles: {
            create: uploaded.map((file) => ({
              storageProvider: 'SUPABASE',
              objectKey: file.objectKey,
              originalFileName: file.originalFileName,
              mimeType: file.mimeType,
              sizeBytes: BigInt(file.sizeBytes),
              checksum: file.checksum,
              uploadedById: user.id,
            })),
          },
        },
        select: eventSelect,
      })
      await transaction.auditLog.create({
        data: {
          actorUserId: user.id,
          action: 'VEHICLE_EVENT_SUBMITTED',
          entityType: 'VEHICLE_EVENT',
          entityId: event.id,
          metadata: {
            vehicleId: event.vehicleId,
            eventType: event.eventType,
            evidenceCount: uploaded.length,
            ...(event.supersedesEventId
              ? { supersedesEventId: event.supersedesEventId }
              : {}),
          },
        },
      })
      return event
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

function serializeEvent<
  T extends {
    eventDate: Date
    submittedAt: Date
    reviewedAt: Date | null
    evidenceFiles: { sizeBytes: bigint }[]
  },
>(event: T) {
  return {
    ...event,
    eventDate: event.eventDate.toISOString(),
    submittedAt: event.submittedAt.toISOString(),
    reviewedAt: event.reviewedAt?.toISOString() ?? null,
    evidenceFiles: event.evidenceFiles.map((file) => ({
      ...file,
      sizeBytes: Number(file.sizeBytes),
    })),
  }
}
