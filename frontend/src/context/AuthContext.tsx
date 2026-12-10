import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchCurrentUser,
  loginAdmin,
  loginUser,
  logoutUser,
  registerUser,
  setPreviewRole,
} from '../lib/api';
import { DEMO_USERS } from '../lib/demoData';
import type { User, UserRole } from '../types/dvp';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  loadError: string | null;
  isPreviewSession: boolean;
  refresh: () => Promise<void>;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  loginAdministrator: (credentials: { email: string; password: string }) => Promise<void>;
  register: (input: { fullName: string; email: string; password: string }) => Promise<void>;
  enterPreviewSession: (role: Exclude<UserRole, 'VISITOR'>) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPreviewSession, setIsPreviewSession] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const current = await fetchCurrentUser();
      setUser(current);
      setIsPreviewSession(
        current ? Object.values(DEMO_USERS).some((u) => u.id === current.id) : false
      );
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load your account.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const handleUnauth = () => {
      setUser(null);
      setIsPreviewSession(false);
      setLoading(false);
    };
    window.addEventListener('dvp:authentication-required', handleUnauth);
    return () => {
      window.removeEventListener('dvp:authentication-required', handleUnauth);
    };
  }, [refresh]);

  const login = useCallback(async (credentials: { email: string; password: string }) => {
    const nextUser = await loginUser(credentials);
    setUser(nextUser);
    setIsPreviewSession(false);
    setLoadError(null);
  }, []);

  const loginAdministrator = useCallback(
    async (credentials: { email: string; password: string }) => {
      const nextUser = await loginAdmin(credentials);
      setUser(nextUser);
      setIsPreviewSession(false);
      setLoadError(null);
    },
    []
  );

  const register = useCallback(
    async (input: { fullName: string; email: string; password: string }) => {
      const nextUser = await registerUser(input);
      setUser(nextUser);
      setIsPreviewSession(false);
      setLoadError(null);
    },
    []
  );

  const enterPreviewSession = useCallback((role: Exclude<UserRole, 'VISITOR'>) => {
    setPreviewRole(role);
    setUser(DEMO_USERS[role]);
    setIsPreviewSession(true);
    setLoadError(null);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    setIsPreviewSession(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      loadError,
      isPreviewSession,
      refresh,
      login,
      loginAdministrator,
      register,
      enterPreviewSession,
      logout,
    }),
    [
      user,
      loading,
      loadError,
      isPreviewSession,
      refresh,
      login,
      loginAdministrator,
      register,
      enterPreviewSession,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
