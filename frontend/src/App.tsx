import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import HomePage from './pages/HomePage';
import HowItWorksPage from './pages/HowItWorksPage';
import VerifyPage, { VerifyContent } from './pages/VerifyPage';
import { AdminLoginPage, AuthPage } from './pages/AuthPages';
import DashboardPage from './pages/DashboardPage';
import { NewVehiclePage, VehicleDetailPage, VehiclesPage } from './pages/VehiclePages';
import {
  ContributorApplyPage,
  NewEventPage,
  ReviewQueuePage,
} from './pages/EventAndReviewPages';
import {
  AdminAuditPage,
  AdminContributorsPage,
  AdminOverviewPage,
  AdminUsersPage,
} from './pages/AdminPages';
import type { UserRole } from './types/dvp';

function StatusCard({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: () => void;
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-6 text-ink">
      <section className="max-w-md rounded-xl border border-hairline bg-surface p-7 text-center">
        <h1 className="font-display text-xl font-semibold text-ink">{title}</h1>
        <p className="mt-2.5 text-sm leading-6 text-muted">{message}</p>
        {action && (
          <button
            type="button"
            onClick={action}
            className="mt-5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            Try again
          </button>
        )}
      </section>
    </main>
  );
}

function VerifyRouteShell() {
  const { user, loading } = useAuth();
  if (loading && !user) {
    return <StatusCard title="Loading passport" message="Checking session status…" />;
  }
  if (user) {
    return <WorkspaceLayout />;
  }
  return <VerifyPage />;
}

function VerifyRouteOutlet() {
  const { user } = useAuth();
  return user ? <VerifyContent embedded /> : null;
}

function RequireAuth() {
  const { user, loading, loadError, refresh } = useAuth();
  if (loading && !user) {
    return <StatusCard title="Loading account" message="Checking your sign-in…" />;
  }
  if (loadError && !user) {
    return (
      <StatusCard
        title="Unable to verify sign-in"
        message={loadError}
        action={() => void refresh()}
      />
    );
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function RequireRoles({ roles }: { roles: UserRole[] }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return roles.some((r) => user.roles.includes(r)) ? (
    <Outlet />
  ) : (
    <StatusCard
      title="Access restricted"
      message="Your current account role does not have access to this workspace area."
    />
  );
}

function RequireAdmin() {
  const { user, loading } = useAuth();
  if (loading && !user) {
    return (
      <StatusCard
        title="Loading administrator console"
        message="Checking administrator session…"
      />
    );
  }
  return user && user.roles.includes('ADMIN') ? (
    <Outlet />
  ) : (
    <Navigate to="/admin/login" replace />
  );
}

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-6 text-center text-ink">
      <div>
        <p className="font-mono text-sm font-medium text-accent">404</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Page not found</h1>
        <p className="mt-2 text-sm text-muted">
          The requested vehicle passport or workspace page does not exist.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Return to home page
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Public or Signed-In Verify */}
            <Route element={<VerifyRouteShell />}>
              <Route path="/verify" element={<VerifyRouteOutlet />} />
              <Route path="/verify/:token" element={<VerifyRouteOutlet />} />
            </Route>

            {/* Authenticated Workspace */}
            <Route element={<RequireAuth />}>
              <Route element={<WorkspaceLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />

                <Route element={<RequireRoles roles={['OWNER', 'ADMIN']} />}>
                  <Route path="/vehicles" element={<VehiclesPage />} />
                  <Route path="/vehicles/new" element={<NewVehiclePage />} />
                  <Route path="/vehicles/:vehicleId" element={<VehicleDetailPage />} />
                </Route>

                <Route element={<RequireRoles roles={['VISITOR', 'OWNER', 'CONTRIBUTOR']} />}>
                  <Route path="/contributor/apply" element={<ContributorApplyPage />} />
                </Route>

                <Route element={<RequireRoles roles={['OWNER', 'CONTRIBUTOR', 'ADMIN']} />}>
                  <Route path="/events/new" element={<NewEventPage />} />
                </Route>

                <Route element={<RequireRoles roles={['OWNER', 'ADMIN']} />}>
                  <Route path="/vehicles/:vehicleId/events/new" element={<NewEventPage />} />
                </Route>

                <Route element={<RequireRoles roles={['REVIEWER', 'ADMIN']} />}>
                  <Route path="/review/events" element={<ReviewQueuePage />} />
                </Route>
              </Route>
            </Route>

            {/* Admin Console */}
            <Route element={<RequireAdmin />}>
              <Route element={<WorkspaceLayout isAdminShell />}>
                <Route path="/admin/overview" element={<AdminOverviewPage />} />
                <Route path="/admin/contributors" element={<AdminContributorsPage />} />
                <Route path="/admin/reviews" element={<ReviewQueuePage />} />
                <Route path="/admin/vehicles" element={<VehiclesPage />} />
                <Route path="/admin/vehicles/:vehicleId" element={<VehicleDetailPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
                <Route path="/admin/audit" element={<AdminAuditPage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
