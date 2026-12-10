import { apiClient } from './api'
import type { ContributorEventType } from './contributors'

export type EventStatus =
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'ANCHOR_PENDING'
  | 'ANCHORED'
  | 'ANCHOR_FAILED'
  | 'SUPERSEDED'

export type EventEvidence = {
  id: string
  originalFileName: string
  mimeType: string
  sizeBytes: number
  checksum: string
}

export type EventAnchor = {
  id: string
  attempt: number
  chainId: string
  contractAddress: string
  transactionHash: string | null
  blockNumber: string | null
  recordHash: string
  status: 'PENDING' | 'SUBMITTED' | 'CONFIRMED' | 'FAILED'
  submittedAt: string
  confirmedAt: string | null
}

export type VehicleEvent = {
  id: string
  vehicleId: string
  eventType: ContributorEventType
  eventDate: string
  submittedAt: string
  description: string
  mileageKm: number | null
  locationText: string | null
  status: EventStatus
  rejectionReason: string | null
  supersedesEventId: string | null
  canonicalHash: string | null
  canonicalSchemaVersion: number | null
  reviewedAt: string | null
  vehicle: {
    id: string
    vin: string
    make: string
    model: string
    modelYear: number | null
  }
  submittedBy: { id: string; fullName: string }
  reviewedBy: { id: string; fullName: string } | null
  contributorProfile: { organizationName: string } | null
  evidenceFiles: EventEvidence[]
  anomalies: {
    id: string
    anomalyType: 'MILEAGE_ROLLBACK'
    severity: 'LOW' | 'MEDIUM' | 'HIGH'
    status: 'OPEN' | 'UNDER_REVIEW'
  }[]
  blockchainAnchors: EventAnchor[]
}

export type PublicVehicleEvent = Pick<
  VehicleEvent,
  'eventType' | 'eventDate' | 'mileageKm' | 'status'
> & {
  integrityStatus: 'MATCH' | 'MISMATCH' | 'NOT_ANCHORED' | 'UNAVAILABLE'
  anchor?: {
    chainId: string
    contractAddress: string
    transactionHash: string | null
    blockNumber: string | null
    confirmedAt: string | null
  }
}

export type MileageAnomaly = {
  id: string
  anomalyType: 'MILEAGE_ROLLBACK'
  severity: 'LOW' | 'MEDIUM' | 'HIGH'
  status: 'OPEN' | 'UNDER_REVIEW'
  createdAt: string
  event: {
    id: string
    eventDate: string
    mileageKm: number | null
    vehicle: {
      id: string
      vin: string
      make: string
      model: string
    }
  }
}

export async function submitVehicleEvent(input: {
  vehicleId?: string
  vin?: string
  event: {
    eventType: ContributorEventType
    eventDate: string
    description: string
    mileageKm?: number
    locationText?: string
    supersedesEventId?: string
  }
  evidence: File[]
}): Promise<VehicleEvent> {
  const form = new FormData()
  form.append(
    'event',
    JSON.stringify({
      ...input.event,
      ...(input.vehicleId ? {} : { vin: input.vin }),
    }),
  )
  for (const file of input.evidence) {
    form.append('evidence', file)
  }

  const url = input.vehicleId
    ? `/vehicles/${encodeURIComponent(input.vehicleId)}/events`
    : '/events'
  const response = await apiClient.post<{
    success: true
    data: { event: VehicleEvent }
  }>(url, form)
  return response.data.data.event
}

export async function getVehicleEvents(
  vehicleId: string,
): Promise<VehicleEvent[]> {
  const response = await apiClient.get<{
    success: true
    data: { events: VehicleEvent[] }
  }>(`/vehicles/${encodeURIComponent(vehicleId)}/events`)
  return response.data.data.events
}

export async function getMyEvents(): Promise<VehicleEvent[]> {
  const response = await apiClient.get<{
    success: true
    data: { events: VehicleEvent[] }
  }>('/events/mine')
  return response.data.data.events
}

export async function getReviewQueue(params?: {
  search?: string
  eventType?: ContributorEventType
}): Promise<VehicleEvent[]> {
  const response = await apiClient.get<{
    success: true
    data: { events: VehicleEvent[] }
  }>('/events/review', { params })
  return response.data.data.events
}

export async function getReviewHistory(params?: {
  search?: string
  eventType?: ContributorEventType
  status?: EventStatus
}): Promise<VehicleEvent[]> {
  const response = await apiClient.get<{
    success: true
    data: { events: VehicleEvent[] }
  }>('/events/review/history', { params })
  return response.data.data.events
}

export async function getAnchorQueue(): Promise<VehicleEvent[]> {
  const response = await apiClient.get<{
    success: true
    data: { events: VehicleEvent[] }
  }>('/events/anchor')
  return response.data.data.events
}

export async function reviewVehicleEvent(
  eventId: string,
  input: { status: 'APPROVED' | 'REJECTED'; rejectionReason?: string },
): Promise<{ event: VehicleEvent; mileageAnomaly: boolean }> {
  const response = await apiClient.patch<{
    success: true
    data: { event: VehicleEvent; mileageAnomaly: boolean }
  }>(`/events/${encodeURIComponent(eventId)}/review`, input)
  return response.data.data
}

export async function anchorVehicleEvent(eventId: string): Promise<VehicleEvent> {
  const response = await apiClient.post<{
    success: true
    data: { event: VehicleEvent }
  }>(`/events/${encodeURIComponent(eventId)}/anchor`)
  return response.data.data.event
}

export async function getMileageAnomalies(): Promise<MileageAnomaly[]> {
  const response = await apiClient.get<{
    success: true
    data: { anomalies: MileageAnomaly[] }
  }>('/events/anomalies')
  return response.data.data.anomalies
}

export async function resolveMileageAnomaly(
  anomalyId: string,
  input: { status: 'RESOLVED' | 'DISMISSED'; resolutionNote: string },
): Promise<void> {
  await apiClient.patch(`/events/anomalies/${encodeURIComponent(anomalyId)}`, input)
}

export function getEvidenceDownloadUrl(
  eventId: string,
  evidenceId: string,
): string {
  return apiClient.getUri({
    url: `/events/${encodeURIComponent(eventId)}/evidence/${encodeURIComponent(evidenceId)}/download`,
  })
}
