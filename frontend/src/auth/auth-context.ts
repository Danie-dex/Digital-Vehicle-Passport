import { createContext } from 'react'
import type { AuthUser } from '../services/auth'

export type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  loadError: string | null
  refresh: () => Promise<void>
  register: (input: {
    fullName: string
    email: string
    password: string
  }) => Promise<void>
  login: (input: { email: string; password: string }) => Promise<void>
  loginAdministrator: (input: {
    email: string
    password: string
  }) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
