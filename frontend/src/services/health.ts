import axios from 'axios'

export type ApiHealth = {
  status: 'ok' | 'degraded'
  database: {
    status: 'connected' | 'not_configured' | 'unavailable'
  }
  storage: {
    status: 'connected' | 'not_configured' | 'unavailable' | 'misconfigured'
  }
  timestamp: string
}

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'

export async function getApiHealth(signal: AbortSignal): Promise<ApiHealth> {
  const response = await axios.get<unknown>(`${apiBaseUrl}/health`, { signal })
  const payload = response.data

  if (!isHealthResponse(payload)) {
    throw new Error('The API returned an invalid health response.')
  }

  return payload.data
}

function isHealthResponse(
  value: unknown,
): value is { success: true; data: ApiHealth } {
  if (typeof value !== 'object' || value === null || !('data' in value)) {
    return false
  }

  const data = value.data
  if (
    !('success' in value) ||
    value.success !== true ||
    typeof data !== 'object' ||
    data === null ||
    !('database' in data) ||
    !('storage' in data) ||
    !('status' in data) ||
    !('timestamp' in data) ||
    typeof data.timestamp !== 'string' ||
    (data.status !== 'ok' && data.status !== 'degraded')
  ) {
    return false
  }

  const storage = data.storage
  return (
    typeof data.database === 'object' &&
    data.database !== null &&
    'status' in data.database &&
    (data.database.status === 'connected' ||
      data.database.status === 'not_configured' ||
      data.database.status === 'unavailable') &&
    typeof storage === 'object' &&
    storage !== null &&
    'status' in storage &&
    (storage.status === 'connected' ||
      storage.status === 'not_configured' ||
      storage.status === 'unavailable' ||
      storage.status === 'misconfigured')
  )
}

