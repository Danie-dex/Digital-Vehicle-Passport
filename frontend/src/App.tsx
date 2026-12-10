import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'
import { AppLayout } from './components/layout/AppLayout'
import { AdminLayout } from './components/layout/AdminLayout'
import {
  PublicLandingPage,
  PublicSiteFooter,
  PublicSiteHeader,
} from './components/landing/PublicLandingPage'
import { HowItWorksPage } from './pages/HowItWorksPage'
import { AdminOverviewPage } from './pages/AdminOverviewPage'
import { AdminLoginPage } from './pages/AdminLoginPage'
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
import type { AuthRole } from './services/auth'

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
    <div className="public-site min-h-screen">
      <PublicSiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-10">
        <VerificationPage />
      </main>
      <PublicSiteFooter />
    </div>
  )
}

function VerificationRoute() {
  const { user, loading } = useAuth()

  if (loading && !user) {
    return <AuthStatusPage message="Checking your sign-in…" />
  }

  return user ? <AppLayout /> : <PublicVerificationPage />
}

function RequireAuthentication() {
  const { user, loading, loadError, refresh } = useAuth()

  if (loading && !user) {
    return <AuthStatusPage message="Checking your sign-in…" />
  }
  if (loadError && !user) {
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

function RequireAdmin() {
  const { user, loading } = useAuth()
  if (loading && !user) {
    return <AuthStatusPage message="Checking your administrator session…" />
  }
  if (!user) {
    return <Navigate replace to="/admin/login" />
  }
  if (!user.roles.includes('ADMIN')) {
    return <Navigate replace to="/admin/login" />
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
            className="mt-5 rounded-md bg-primary px-4 py-2 font-semibold text-on-primary"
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

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<PublicLandingPage />} path="/" />
        <Route element={<HowItWorksPage />} path="/how-it-works" />
        <Route element={<SignInPage mode="login" />} path="/login" />
        <Route element={<SignInPage mode="register" />} path="/register" />
        <Route element={<AdminLoginPage />} path="/admin/login" />
        <Route element={<VerificationRoute />}>
          <Route element={<VerificationPage />} path="/verify" />
          <Route element={<VerificationPage />} path="/verify/:token" />
        </Route>
        <Route element={<RequireAuthentication />}>
          <Route element={<AppLayout />}>
            <Route element={<DashboardPage />} path="/dashboard" />
            <Route element={<RequireRoles roles={['OWNER', 'ADMIN']} />}>
              <Route element={<VehiclesPage />} path="/vehicles" />
              <Route element={<VehicleRegistrationPage />} path="/vehicles/new" />
              <Route element={<VehiclePassportPage />} path="/vehicles/:vehicleId" />
            </Route>
            <Route element={<RequireRoles roles={['VISITOR', 'OWNER', 'CONTRIBUTOR']} />}>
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
          </Route>
        </Route>
        <Route element={<RequireAdmin />}>
          <Route element={<AdminLayout />}>
            <Route element={<AdminOverviewPage />} path="/admin/overview" />
            <Route
              element={<ContributorManagementPage />}
              path="/admin/contributors"
            />
            <Route element={<ReviewQueuePage />} path="/admin/reviews" />
            <Route element={<VehiclesPage />} path="/admin/vehicles" />
            <Route
              element={<VehiclePassportPage />}
              path="/admin/vehicles/:vehicleId"
            />
            <Route element={<UserManagementPage />} path="/admin/users" />
            <Route element={<AuditLogPage />} path="/admin/audit" />
          </Route>
        </Route>
        <Route element={<NotFoundPage />} path="*" />
      </Routes>
    </AuthProvider>
  )
}

export default App
