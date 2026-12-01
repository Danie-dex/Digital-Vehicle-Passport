import { useEffect, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  Database,
  Fingerprint,
  ShieldCheck,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'
import { AppLayout } from './components/layout/AppLayout'
import {
  AuditLogPage,
  ContributorManagementPage,
  ContributorApplicationPage,
  DashboardPage,
  EventSubmissionPage,
  ReviewQueuePage,
  SignInPage,
  UserManagementPage,
  VehiclePassportPage,
  VehicleRegistrationPage,
  VehiclesPage,
  VerificationPage,
} from './pages/WorkspacePages'
import { getApiHealth, type ApiHealth } from './services/health'
import type { AuthRole } from './services/auth'

function LandingPage() {
  const [health, setHealth] = useState<ApiHealth>()
  const [healthError, setHealthError] = useState<string>()

  useEffect(() => {
    const controller = new AbortController()

    getApiHealth(controller.signal).then(
      setHealth,
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setHealthError(
            error instanceof Error ? error.message : 'Unable to reach the API.',
          )
        }
      },
    )

    return () => controller.abort()
  }, [])

  const apiAvailable = health !== undefined
  const databaseStatus = health?.database.status ?? 'checking'
  const storageStatus = health?.storage.status ?? 'checking'

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Link aria-label="Digital Vehicle Passport home" className="flex items-center gap-3" to="/">
          <span className="grid size-11 place-items-center rounded-xl bg-cyan-400 text-slate-950">
            <Fingerprint aria-hidden="true" size={24} />
          </span>
          <span>
            <span className="block text-sm font-semibold tracking-wide text-white">
              VEHICLE PASSPORT
            </span>
            <span className="block text-xs text-slate-400">Lifecycle records</span>
          </span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-3">
          <Link
            className="hidden text-sm font-medium text-slate-300 transition hover:text-cyan-200 sm:inline"
            to="/verify"
          >
            Verify a passport
          </Link>
          <Link
            className="inline-flex items-center gap-2 rounded-full border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-cyan-300 hover:text-cyan-200"
            to="/login"
          >
            Sign in <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid w-full max-w-7xl gap-12 px-6 pb-20 pt-16 lg:grid-cols-[1.2fr_0.8fr] lg:px-10 lg:pb-28 lg:pt-24">
        <div className="max-w-3xl">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-cyan-200">
            <Activity aria-hidden="true" size={14} />
            A clearer view of vehicle history
          </p>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
            Vehicle records, connected by design.
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300">
            A digital passport for selected vehicle lifecycle events, with
            reviewable records and integrity checks for information that has
            been anchored.
          </p>
          <p className="mt-5 max-w-2xl text-sm leading-6 text-slate-400">
            Integrity checks can reveal changes to an anchored record; they do
            not establish that the original information was factually true.
          </p>
          <a
            className="mt-9 inline-flex items-center gap-2 rounded-lg bg-cyan-300 px-5 py-3 font-semibold text-slate-950 transition hover:bg-cyan-200"
            href="#system-status"
          >
            View system status <ArrowUpRight aria-hidden="true" size={18} />
          </a>
          <Link
            className="ml-3 mt-9 inline-flex items-center gap-2 rounded-lg border border-slate-700 px-5 py-3 font-semibold text-slate-200 transition hover:border-cyan-300 hover:text-cyan-200"
            to="/dashboard"
          >
            Explore workspace
          </Link>
        </div>

        <section
          aria-labelledby="system-status"
          className="self-center rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-cyan-950/20 sm:p-8"
          id="system-status"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-400">Foundation</p>
              <h2 className="mt-1 text-2xl font-semibold text-white">
                Service status
              </h2>
            </div>
            <span
              className={`grid size-11 place-items-center rounded-xl ${
                apiAvailable
                  ? 'bg-emerald-300/10 text-emerald-300'
                  : healthError
                    ? 'bg-rose-300/10 text-rose-300'
                    : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Activity aria-hidden="true" size={22} />
            </span>
          </div>

          <div className="mt-7 space-y-3">
            <StatusRow
              icon={<Activity aria-hidden="true" size={18} />}
              label="Backend API"
              value={
                apiAvailable
                  ? 'Connected'
                  : healthError
                    ? 'Unavailable'
                    : 'Checking'
              }
              healthy={apiAvailable}
            />
            <StatusRow
              icon={<Database aria-hidden="true" size={18} />}
              label="PostgreSQL"
              value={formatDatabaseStatus(databaseStatus)}
              healthy={databaseStatus === 'connected'}
            />
            <StatusRow
              icon={<ShieldCheck aria-hidden="true" size={18} />}
              label="Private evidence storage"
              value={formatStorageStatus(storageStatus)}
              healthy={storageStatus === 'connected'}
            />
          </div>

          {healthError && (
            <p className="mt-4 rounded-lg border border-rose-300/20 bg-rose-300/5 p-3 text-sm text-rose-200">
              {healthError}
            </p>
          )}

          {health?.database.status === 'not_configured' && (
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Add a PostgreSQL connection string to the backend environment to
              enable database checks.
            </p>
          )}

          <div className="mt-7 border-t border-slate-800 pt-5">
            <p className="flex items-center gap-2 text-sm text-slate-300">
              <ShieldCheck aria-hidden="true" className="text-cyan-300" size={17} />
              Private data stays off-chain.
            </p>
          </div>
        </section>
      </section>

      <footer className="border-t border-slate-800">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-6 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <span>Digital Vehicle Passport · Development foundation</span>
          <span>Records are reviewable; integrity is not proof of truth.</span>
        </div>
      </footer>
    </main>
  )
}

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-6 text-center text-slate-100">
      <div>
        <h1 className="text-4xl font-semibold text-white">Page not found</h1>
        <Link className="mt-5 inline-block text-cyan-300 hover:text-cyan-200" to="/">
          Return to the home page
        </Link>
      </div>
    </main>
  )
}

function PublicVerificationPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6">
      <header className="mx-auto flex max-w-7xl items-center justify-between">
        <Link className="text-sm font-medium text-cyan-300 hover:text-cyan-200" to="/">
          Digital Vehicle Passport
        </Link>
        <Link className="text-sm font-medium text-slate-300 hover:text-white" to="/login">
          Sign in
        </Link>
      </header>
      <section className="mx-auto mt-10 max-w-7xl">
        <VerificationPage />
      </section>
    </main>
  )
}

function RequireAuthentication() {
  const { user, loading, loadError, refresh } = useAuth()

  if (loading) {
    return <AuthStatusPage message="Checking your sign-in…" />
  }
  if (loadError) {
    return (
      <AuthStatusPage
        action={refresh}
        message={loadError}
        title="Unable to check your sign-in"
      />
    )
  }
  if (!user) {
    return <Navigate replace to="/login" />
  }

  return <Outlet />
}

function RequireRoles({ roles }: { roles: AuthRole[] }) {
  const { user } = useAuth()
  if (!user) {
    return <Navigate replace to="/login" />
  }
  if (!roles.some((role) => user.roles.includes(role))) {
    return <AuthStatusPage message="Your account does not have access to this area." title="Access denied" />
  }
  return <Outlet />
}

function AuthStatusPage({
  message,
  title = 'Loading your account',
  action,
}: {
  message: string
  title?: string
  action?: () => Promise<void>
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-6 text-slate-100">
      <section className="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 text-center">
        <h1 className="text-xl font-semibold text-white">{title}</h1>
        <p className="mt-3 text-sm text-slate-400">{message}</p>
        {action && (
          <button
            className="mt-5 rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950"
            onClick={() => void action()}
            type="button"
          >
            Try again
          </button>
        )}
      </section>
    </main>
  )
}

function StatusRow({
  icon,
  label,
  value,
  healthy,
}: {
  icon: ReactNode
  label: string
  value: string
  healthy: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
      <span className="flex items-center gap-3 text-sm text-slate-300">
        <span className="text-slate-500">{icon}</span>
        {label}
      </span>
      <span
        className={`text-sm font-medium ${
          healthy ? 'text-emerald-300' : 'text-amber-200'
        }`}
      >
        {value}
      </span>
    </div>
  )
}

function formatDatabaseStatus(status: ApiHealth['database']['status'] | 'checking') {
  switch (status) {
    case 'connected':
      return 'Connected'
    case 'unavailable':
      return 'Unavailable'
    case 'not_configured':
      return 'Not configured'
    case 'checking':
      return 'Checking'
  }
}

function formatStorageStatus(status: ApiHealth['storage']['status'] | 'checking') {
  switch (status) {
    case 'connected':
      return 'Connected'
    case 'unavailable':
      return 'Unavailable'
    case 'misconfigured':
      return 'Bucket misconfigured'
    case 'not_configured':
      return 'Not configured'
    case 'checking':
      return 'Checking'
  }
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<LandingPage />} path="/" />
        <Route element={<SignInPage mode="login" />} path="/login" />
        <Route element={<SignInPage mode="register" />} path="/register" />
        <Route element={<PublicVerificationPage />} path="/verify" />
        <Route element={<PublicVerificationPage />} path="/verify/:token" />
        <Route element={<RequireAuthentication />}>
          <Route element={<AppLayout />}>
            <Route element={<DashboardPage />} path="/dashboard" />
            <Route element={<RequireRoles roles={['OWNER', 'ADMIN']} />}>
              <Route element={<VehiclesPage />} path="/vehicles" />
              <Route element={<VehicleRegistrationPage />} path="/vehicles/new" />
              <Route element={<VehiclePassportPage />} path="/vehicles/:vehicleId" />
            </Route>
            <Route element={<RequireRoles roles={['OWNER', 'CONTRIBUTOR']} />}>
              <Route
                element={<ContributorApplicationPage />}
                path="/contributor/apply"
              />
            </Route>
            <Route element={<RequireRoles roles={['OWNER', 'CONTRIBUTOR', 'ADMIN']} />}>
              <Route element={<EventSubmissionPage />} path="/events/new" />
            </Route>
            <Route element={<RequireRoles roles={['OWNER', 'ADMIN']} />}>
              <Route
                element={<EventSubmissionPage />}
                path="/vehicles/:vehicleId/events/new"
              />
            </Route>
            <Route element={<RequireRoles roles={['REVIEWER', 'ADMIN']} />}>
              <Route element={<ReviewQueuePage />} path="/review/events" />
            </Route>
            <Route element={<RequireRoles roles={['ADMIN']} />}>
              <Route
                element={<ContributorManagementPage />}
                path="/admin/contributors"
              />
              <Route element={<UserManagementPage />} path="/admin/users" />
              <Route element={<AuditLogPage />} path="/admin/audit" />
            </Route>
          </Route>
        </Route>
        <Route element={<NotFoundPage />} path="*" />
      </Routes>
    </AuthProvider>
  )
}

export default App
