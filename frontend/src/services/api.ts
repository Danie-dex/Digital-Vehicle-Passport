import axios from 'axios'
import { shouldInvalidateAuthentication } from '../auth/authentication-error'

declare module 'axios' {
  interface AxiosRequestConfig {
    skipAuthenticationInvalidation?: boolean
  }
}

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
})

export const AUTHENTICATION_REQUIRED_EVENT = 'dvp:authentication-required'

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      shouldInvalidateAuthentication(
        error.response?.status,
        error.config?.skipAuthenticationInvalidation,
      ) &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new Event(AUTHENTICATION_REQUIRED_EVENT))
    }

    return Promise.reject(error)
  },
)

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) {
    return fallback
  }

  const payload: unknown = error.response?.data
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof payload.error === 'object' &&
    payload.error !== null &&
    'message' in payload.error &&
    typeof payload.error.message === 'string'
  ) {
    return payload.error.message
  }

  return fallback
}
