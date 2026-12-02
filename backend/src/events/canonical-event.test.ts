import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canonicalEventJson,
  canonicalEventPayload,
  hashCanonicalEvent,
  type CanonicalEventInput,
} from './canonical-event.ts'

const event: CanonicalEventInput = {
  id: '2e3b50bb-3dcb-4d80-b9b6-dab62357a444',
  vehicleId: '51c468e8-c991-4ba7-90b5-280a7af7d6ef',
  eventType: 'MAINTENANCE',
  eventDate: new Date('2026-01-20T00:00:00.000Z'),
  submittedAt: new Date('2026-01-21T12:30:00.000Z'),
  description: 'Oil change\r\nand inspection',
  mileageKm: 12000,
  locationText: '  Service Centre  ',
  contributorProfileId: '981caa63-2b44-4f48-b0d7-61a0e047a324',
  supersedesEventId: null,
  evidenceFiles: [
    { checksum: 'b'.repeat(64) },
    { checksum: 'a'.repeat(64) },
  ],
}

test('canonical event payload normalizes text and sorts evidence checksums', () => {
  const payload = canonicalEventPayload(event)
  assert.equal(payload.description, 'Oil change\nand inspection')
  assert.equal(payload.locationText, 'Service Centre')
  assert.deepEqual(payload.evidenceChecksums, ['a'.repeat(64), 'b'.repeat(64)])
  assert.equal(payload.eventDate, '2026-01-20T00:00:00.000Z')
})

test('canonical serialization and hash do not depend on evidence input order', () => {
  const reversed = { ...event, evidenceFiles: [...event.evidenceFiles].reverse() }
  assert.equal(canonicalEventJson(event), canonicalEventJson(reversed))
  assert.equal(hashCanonicalEvent(event), hashCanonicalEvent(reversed))
})

test('canonical hash changes when an immutable event value changes', () => {
  assert.notEqual(
    hashCanonicalEvent(event),
    hashCanonicalEvent({ ...event, mileageKm: 12001 }),
  )
})

test('canonical payload rejects malformed evidence checksums', () => {
  assert.throws(
    () => canonicalEventPayload({ ...event, evidenceFiles: [{ checksum: 'invalid' }] }),
    /64-character SHA-256/,
  )
})
