import { apiClient } from './api'

export type DashboardStatistics = {
  totalVehicles: number
  pendingEvents: number
  integrityChecks: number
  mileageAlerts: number
}

type DashboardStatisticsResponse = {
  success: true
  data: { statistics: DashboardStatistics }
}

export async function getDashboardStatistics(): Promise<DashboardStatistics> {
  const response = await apiClient.get<DashboardStatisticsResponse>(
    '/dashboard/statistics',
  )
  return response.data.data.statistics
}
