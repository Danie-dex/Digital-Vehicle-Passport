import { apiClient } from './api'
import type { AuthRole } from './auth'

export type AdminUser = {
  id: string
  fullName: string
  email: string
  isActive: boolean
  createdAt: string
  roles: AuthRole[]
  contributor: {
    organizationName: string
    contributorType: 'SERVICE_CENTER' | 'INSPECTION_AGENCY' | 'OTHER'
    applicationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
    eventPermissions: string[]
  } | null
}

export type Pagination = {
  page: number
  limit: number
  total: number
  totalPages: number
}

export type AdminUserList = {
  users: AdminUser[]
  pagination: Pagination
}

export type AuditRecord = {
  id: string
  action: string
  entityType: string
  entityId: string
  status: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
  actor: { id: string; fullName: string } | null
}

export type AuditList = {
  records: AuditRecord[]
  pagination: Pagination
}

export type AdminOverview = {
  totalUsers: number
  totalVehicles: number
  pendingContributorApplications: number
  approvedContributorApplications: number
  pendingSubmissions: number
  approvedSubmissions: number
  rejectedSubmissions: number
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const response = await apiClient.get<{
    success: true
    data: { overview: AdminOverview }
  }>('/admin/overview')
  return response.data.data.overview
}

export async function listAdminUsers(params: {
  page: number
  limit: number
  search?: string
  role?: AuthRole
  status?: 'ACTIVE' | 'INACTIVE'
}): Promise<AdminUserList> {
  const response = await apiClient.get<{
    success: true
    data: AdminUserList
  }>('/admin/users', { params })
  return response.data.data
}

export async function setUserActive(
  userId: string,
  isActive: boolean,
): Promise<void> {
  await apiClient.patch(`/auth/users/${userId}/activation`, { isActive })
}

export async function listAuditRecords(params: {
  page: number
  limit: number
  search?: string
  action?: string
  actorId?: string
  from?: string
  to?: string
}): Promise<AuditList> {
  const response = await apiClient.get<{
    success: true
    data: AuditList
  }>('/admin/audit', { params })
  return response.data.data
}
