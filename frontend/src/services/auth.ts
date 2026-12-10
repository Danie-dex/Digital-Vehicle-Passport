import axios from 'axios'
import { apiClient } from './api'

export type AuthRole =
  | 'VISITOR'
  | 'OWNER'
  | 'CONTRIBUTOR'
  | 'REVIEWER'
  | 'ADMIN'

export type AuthUser = {
  id: string
  fullName: string
  email: string
  phone: string | null
  roles: AuthRole[]
  createdAt: string
}

type AuthResponse = {
  success: true
  data: { user: AuthUser }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const response = await apiClient.get<AuthResponse>('/auth/me')
    return response.data.data.user
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      return null
    }

    throw error
  }
}

export async function registerAccount(input: {
  fullName: string
  email: string
  password: string
}): Promise<AuthUser> {
  await apiClient.post<AuthResponse>('/auth/register', input)
  return requireEstablishedSession()
}

export async function signIn(input: {
  email: string
  password: string
}): Promise<AuthUser> {
  await apiClient.post<AuthResponse>('/auth/login', input)
  return requireEstablishedSession()
}

export async function signInAdministrator(input: {
  email: string
  password: string
}): Promise<AuthUser> {
  await apiClient.post<AuthResponse>('/auth/admin/login', input)
  return requireEstablishedSession()
}

export async function signOut(): Promise<void> {
  await apiClient.post('/auth/logout')
}

async function requireEstablishedSession(): Promise<AuthUser> {
  const user = await getCurrentUser()
  if (!user) {
    throw new Error(
      'Sign-in succeeded, but the session could not be established. Check the API cookie configuration and try again.',
    )
  }
  return user
}
