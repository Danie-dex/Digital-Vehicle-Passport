import { apiClient } from './api'

export const contributorEventTypes = [
  'MAINTENANCE',
  'MILEAGE',
  'INSPECTION',
  'OWNERSHIP_STATUS',
] as const

export type ContributorEventType = (typeof contributorEventTypes)[number]
export type ContributorType = 'SERVICE_CENTER' | 'INSPECTION_AGENCY' | 'OTHER'
export type ContributorStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

export type ContributorApplication = {
  id: string
  organizationName: string
  contributorType: ContributorType
  applicationStatus: ContributorStatus
  eventPermissions: ContributorEventType[]
  createdAt: string
  updatedAt: string
  reviewedBy?: { id: string; fullName: string } | null
  reviewedAt?: string | null
  rejectionReason?: string | null
  decisionHistory?: {
    id: string
    status: ContributorStatus
    eventPermissions: ContributorEventType[]
    decisionReason: string | null
    decidedAt: string
    decidedBy: { id: string; fullName: string }
  }[]
}

export type AdminContributorApplication = ContributorApplication & {
  user: {
    id: string
    fullName: string
    email: string
    isActive: boolean
  }
  reviewedBy: { id: string; fullName: string } | null
  reviewedAt: string | null
  rejectionReason: string | null
  decisionHistory: {
    id: string
    status: ContributorStatus
    eventPermissions: ContributorEventType[]
    decisionReason: string | null
    decidedAt: string
    decidedBy: { id: string; fullName: string }
  }[]
}

type ApplicationResponse = {
  success: true
  data: { application: ContributorApplication }
}

export async function getMyContributorApplication(): Promise<ContributorApplication | null> {
  const response = await apiClient.get<{
    success: true
    data: { application: ContributorApplication | null }
  }>('/contributors/me')
  return response.data.data.application
}

export async function submitContributorApplication(input: {
  organizationName: string
  contributorType: ContributorType
}): Promise<ContributorApplication> {
  const response = await apiClient.post<ApplicationResponse>(
    '/contributors/applications',
    input,
  )
  return response.data.data.application
}

export type ContributorApplicationList = {
  applications: AdminContributorApplication[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export async function getContributorApplications(params?: {
  page?: number
  limit?: number
  search?: string
  status?: ContributorStatus
}): Promise<ContributorApplicationList> {
  const response = await apiClient.get<{
    success: true
    data: ContributorApplicationList
  }>('/contributors/applications', { params })
  return response.data.data
}

export async function reviewContributorApplication(
  applicationId: string,
  input: {
    status: 'APPROVED' | 'REJECTED' | 'SUSPENDED'
    eventPermissions?: ContributorEventType[]
    reviewNote?: string
  },
): Promise<AdminContributorApplication> {
  const response = await apiClient.patch<{
    success: true
    data: { application: AdminContributorApplication }
  }>(`/contributors/applications/${applicationId}`, input)
  return response.data.data.application
}
