import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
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
  signInAdministrator,
  signOut,
} from '../services/auth'
import type { AuthUser } from '../services/auth'

const SESSION_RECHECK_INTERVAL_MS = 60_000

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const sessionChannel = useRef<BroadcastChannel | null>(null)
  const lastSessionCheck = useRef(0)
  const userId = user?.id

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
    const channel =
      typeof BroadcastChannel === 'undefined'
        ? null
        : new BroadcastChannel('dvp-auth-session')
    sessionChannel.current = channel

    const handleAuthenticationRequired = () => {
      setUser(null)
      setLoadError(null)
      setLoading(false)
    }

    const checkSessionWhenVisible = () => {
      if (document.visibilityState === 'hidden') return

      const now = Date.now()
      if (now - lastSessionCheck.current < 1000) return
      lastSessionCheck.current = now
      void refresh()
    }

    if (channel) {
      channel.onmessage = () => {
        lastSessionCheck.current = Date.now()
        void refresh()
      }
    }
    window.addEventListener(
      AUTHENTICATION_REQUIRED_EVENT,
      handleAuthenticationRequired,
    )
    window.addEventListener('focus', checkSessionWhenVisible)
    document.addEventListener('visibilitychange', checkSessionWhenVisible)

    let active = true
    lastSessionCheck.current = Date.now()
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
      sessionChannel.current = null
      channel?.close()
      window.removeEventListener(
        AUTHENTICATION_REQUIRED_EVENT,
        handleAuthenticationRequired,
      )
      window.removeEventListener('focus', checkSessionWhenVisible)
      document.removeEventListener('visibilitychange', checkSessionWhenVisible)
    }
  }, [refresh])

  useEffect(() => {
    if (!userId) return

    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      lastSessionCheck.current = Date.now()
      void refresh()
    }, SESSION_RECHECK_INTERVAL_MS)

    return () => window.clearInterval(interval)
  }, [refresh, userId])

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      setUser(await signIn(input))
      setLoadError(null)
      sessionChannel.current?.postMessage('session-changed')
    },
    [],
  )

  const loginAdministrator = useCallback(
    async (input: { email: string; password: string }) => {
      setUser(await signInAdministrator(input))
      setLoadError(null)
      sessionChannel.current?.postMessage('session-changed')
    },
    [],
  )

  const register = useCallback(
    async (input: { fullName: string; email: string; password: string }) => {
      setUser(await registerAccount(input))
      setLoadError(null)
      sessionChannel.current?.postMessage('session-changed')
    },
    [],
  )

  const logout = useCallback(async () => {
    await signOut()
    setUser(null)
    sessionChannel.current?.postMessage('session-changed')
  }, [])

  const value: AuthContextValue = useMemo(
    () => ({
      user,
      loading,
      loadError,
      refresh,
      register,
      login,
      loginAdministrator,
      logout,
    }),
    [
      user,
      loading,
      loadError,
      refresh,
      register,
      login,
      loginAdministrator,
      logout,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
