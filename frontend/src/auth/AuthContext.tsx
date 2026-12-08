import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './auth-context'
import type { AuthContextValue } from './auth-context'
import { AUTHENTICATION_REQUIRED_EVENT } from '../services/api'
import {
  getCurrentUser,
  registerAccount,
  signIn,
  signOut,
} from '../services/auth'
import type { AuthUser } from '../services/auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      setUser(await getCurrentUser())
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Unable to load your account.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const handleAuthenticationRequired = () => {
      setUser(null)
      setLoadError(null)
      setLoading(false)
    }

    window.addEventListener(
      AUTHENTICATION_REQUIRED_EVENT,
      handleAuthenticationRequired,
    )

    let active = true
    void getCurrentUser()
      .then(
        (currentUser) => {
          if (active) setUser(currentUser)
        },
        (error: unknown) => {
          if (active) {
            setLoadError(
              error instanceof Error ? error.message : 'Unable to load your account.',
            )
          }
        },
      )
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      window.removeEventListener(
        AUTHENTICATION_REQUIRED_EVENT,
        handleAuthenticationRequired,
      )
    }
  }, [])

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      setUser(await signIn(input))
      setLoadError(null)
    },
    [],
  )

  const register = useCallback(
    async (input: { fullName: string; email: string; password: string }) => {
      setUser(await registerAccount(input))
      setLoadError(null)
    },
    [],
  )

  const logout = useCallback(async () => {
    await signOut()
    setUser(null)
  }, [])

  const value: AuthContextValue = useMemo(
    () => ({ user, loading, loadError, refresh, register, login, logout }),
    [user, loading, loadError, refresh, register, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
