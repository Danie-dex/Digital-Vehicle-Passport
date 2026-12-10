import { apiClient } from './api'
import type { PublicVehicleEvent } from './events'

export type VehicleStatus = 'ACTIVE' | 'INACTIVE'
export type VehicleRelationshipType = 'OWNER' | 'CO_OWNER' | 'AUTHORIZED_AGENT'

export type VehicleOwner = {
  userId: string
  relationshipType: VehicleRelationshipType
  status: 'ACTIVE' | 'INACTIVE'
  validFrom: string
  validTo: string | null
}

export type Vehicle = {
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
  status: VehicleStatus
  createdAt: string
  updatedAt: string
  owners: VehicleOwner[]
}

export type VehicleSummary = Pick<
  Vehicle,
  'id' | 'vin' | 'make' | 'model' | 'modelYear' | 'status' | 'createdAt'
>

export type PublicVehicle = Pick<
  Vehicle,
  'vin' | 'make' | 'model' | 'modelYear' | 'bodyType' | 'color' | 'status' | 'createdAt'
> & { events: PublicVehicleEvent[] }

type VehicleResponse = {
  success: true
  data: { vehicle: Vehicle }
}

export async function listVehicles(input: {
  limit?: number
  cursor?: string
} = {}): Promise<{ vehicles: VehicleSummary[]; nextCursor: string | null }> {
  const response = await apiClient.get<{
    success: true
    data: { vehicles: VehicleSummary[]; nextCursor: string | null }
  }>('/vehicles', { params: input })
  return response.data.data
}

export async function createVehicle(input: {
  vin: string
  make: string
  model: string
  modelYear?: number | null
  bodyType?: string | null
  color?: string | null
  registrationNumber?: string | null
  engineNumber?: string | null
}): Promise<Vehicle> {
  const response = await apiClient.post<VehicleResponse>('/vehicles', input)
  return response.data.data.vehicle
}

export async function getVehicle(vehicleId: string): Promise<Vehicle> {
  const response = await apiClient.get<VehicleResponse>(`/vehicles/${vehicleId}`)
  return response.data.data.vehicle
}

export async function getPublicVehicleByVin(vin: string): Promise<PublicVehicle> {
  const response = await apiClient.get<{
    success: true
    data: { vehicle: PublicVehicle }
  }>(`/verify/vin/${encodeURIComponent(vin)}`, {
    skipAuthenticationInvalidation: true,
  })
  return response.data.data.vehicle
}

export async function getPublicVehicleByToken(
  token: string,
): Promise<PublicVehicle> {
  const response = await apiClient.get<{
    success: true
    data: { vehicle: PublicVehicle }
  }>(`/verify/passport/${encodeURIComponent(token)}`, {
    skipAuthenticationInvalidation: true,
  })
  return response.data.data.vehicle
}
