import { createHash } from 'node:crypto'

export const CANONICAL_EVENT_SCHEMA_VERSION = 1

export type CanonicalEventInput = {
  id: string
  vehicleId: string
  eventType: string
  eventDate: Date
  submittedAt: Date
  description: string
  mileageKm: number | null
  locationText: string | null
  contributorProfileId: string | null
  supersedesEventId: string | null
  evidenceFiles: { checksum: string }[]
}

export function canonicalEventPayload(input: CanonicalEventInput) {
  return {
    schemaVersion: CANONICAL_EVENT_SCHEMA_VERSION,
    eventId: input.id,
    vehicleReference: sha256(input.vehicleId),
    eventType: input.eventType,
    eventDate: input.eventDate.toISOString(),
    submittedAt: input.submittedAt.toISOString(),
    description: normalizeText(input.description),
    mileageKm: input.mileageKm,
    locationText: input.locationText === null ? null : normalizeText(input.locationText),
    contributorReference: input.contributorProfileId
      ? sha256(input.contributorProfileId)
      : null,
    supersedesEventId: input.supersedesEventId,
    evidenceChecksums: input.evidenceFiles
      .map(({ checksum }) => {
        const normalized = checksum.toLowerCase()
        if (!/^[0-9a-f]{64}$/.test(normalized)) {
          throw new Error('Evidence checksums must be 64-character SHA-256 hex strings.')
        }
        return normalized
      })
      .sort(),
  }
}

export function canonicalEventJson(input: CanonicalEventInput): string {
  return canonicalize(canonicalEventPayload(input))
}

export function hashCanonicalEvent(input: CanonicalEventInput): string {
  return sha256(canonicalEventJson(input))
}

function normalizeText(value: string): string {
  return value.normalize('NFC').replace(/\r\n?/g, '\n').trim()
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error('Canonical event values must be finite JSON numbers.')
    }
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(',')}]`
  }

  const entries = Object.entries(value).sort(([left], [right]) =>
    left < right ? -1 : left > right ? 1 : 0,
  )
  return `{${entries
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalize(entry)}`)
    .join(',')}}`
}
