import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  Car,
  ClipboardCheck,
  FilePlus2,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from './ui';
import type { UserRole } from '../types/dvp';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  roles?: UserRole[];
  excludeRoles?: UserRole[];
}

interface NavGroup {
  label: string;
  links: NavItem[];
}

const WORKSPACE_NAV: NavGroup[] = [
  {
    label: 'Workspace',
    links: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'My vehicles', to: '/vehicles', icon: Car, roles: ['OWNER', 'ADMIN'] },
      { label: 'Verify vehicle', to: '/verify', icon: Search },
    ],
  },
  {
    label: 'Records',
    links: [
      {
        label: 'Contributor application',
        to: '/contributor/apply',
        icon: Building2,
        roles: ['VISITOR', 'OWNER', 'CONTRIBUTOR'],
      },
      {
        label: 'Submit an event',
        to: '/events/new',
        icon: FilePlus2,
        roles: ['OWNER', 'CONTRIBUTOR', 'ADMIN'],
      },
      {
        label: 'Review queue',
        to: '/review/events',
        icon: ClipboardCheck,
        roles: ['REVIEWER', 'ADMIN'],
        excludeRoles: ['ADMIN'],
      },
    ],
  },
  {
    label: 'Administration',
    links: [
      { label: 'Admin overview', to: '/admin/overview', icon: ShieldCheck, roles: ['ADMIN'] },
      { label: 'Contributors', to: '/admin/contributors', icon: Building2, roles: ['ADMIN'] },
      { label: 'Submission reviews', to: '/admin/reviews', icon: ClipboardCheck, roles: ['ADMIN'] },
      { label: 'Vehicle registry', to: '/admin/vehicles', icon: Car, roles: ['ADMIN'] },
      { label: 'User access', to: '/admin/users', icon: Users, roles: ['ADMIN'] },
      { label: 'Audit log', to: '/admin/audit', icon: Activity, roles: ['ADMIN'] },
    ],
  },
];

function getBreadcrumbTitle(pathname: string): string {
  if (pathname.startsWith('/admin/overview')) return 'Admin Overview';
  if (pathname.startsWith('/admin/contributors')) return 'Contributors';
  if (pathname.startsWith('/admin/reviews')) return 'Submission Reviews';
  if (pathname.startsWith('/admin/vehicles')) return 'Vehicle Registry';
  if (pathname.startsWith('/admin/users')) return 'User Access';
  if (pathname.startsWith('/admin/audit')) return 'Audit Log';
  if (pathname.startsWith('/review')) return 'Review Queue';
  if (pathname.startsWith('/events')) return 'Submit Event';
  if (pathname.startsWith('/vehicles/new')) return 'Register Vehicle';
  if (pathname.startsWith('/vehicles')) return 'Vehicle Passports';
  if (pathname.startsWith('/contributor')) return 'Contributor Application';
  if (pathname.startsWith('/verify')) return 'Public Verification';
  return 'Dashboard';
}

export function WorkspaceLayout({ isAdminShell = false }: { isAdminShell?: boolean }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, isPreviewSession, enterPreviewSession, logout } = useAuth();

  const sectionLabel = getBreadcrumbTitle(pathname);
  const initials =
    user?.fullName
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() ?? 'DV';

  async function handleLogout() {
    setSignOutError(null);
    try {
      await logout();
      navigate(isAdminShell ? '/admin/login' : '/login', { replace: true });
    } catch {
      setSignOutError('Unable to sign out. Please try again.');
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink lg:pl-64">
      {/* Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-hairline bg-surface px-4 py-5 ${
          sidebarOpen ? 'flex' : 'hidden'
        } lg:flex`}
      >
        <div className="flex items-center justify-between px-2">
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="font-display text-base font-bold tracking-tight text-ink whitespace-nowrap"
          >
            Digital Vehicle Passport
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1.5 text-muted hover:bg-subtle hover:text-ink lg:hidden"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <Link
          to="/"
          onClick={() => setSidebarOpen(false)}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-muted transition-colors hover:border-hairline-strong hover:text-ink"
        >
          <Home size={14} aria-hidden="true" />
          <span>Public home</span>
        </Link>

        <nav aria-label="Workspace sections" className="mt-6 flex-1 space-y-6 overflow-y-auto">
          {WORKSPACE_NAV.map((group) => {
            const visibleLinks = group.links.filter((link) => {
              const roleOk =
                !link.roles || link.roles.some((r) => user?.roles.includes(r));
              const notExcluded =
                !link.excludeRoles || !link.excludeRoles.some((r) => user?.roles.includes(r));
              return roleOk && notExcluded;
            });
            if (visibleLinks.length === 0) return null;

            return (
              <section key={group.label} aria-label={group.label}>
                <h2 className="mb-1.5 px-3 text-xs font-medium text-muted">
                  {group.label}
                </h2>
                <ul className="space-y-0.5">
                  {visibleLinks.map(({ label, to, icon: Icon }) => (
                    <li key={to}>
                      <NavLink
                        to={to}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${
                            isActive
                              ? 'bg-accent-tint font-medium text-accent-ink'
                              : 'text-muted hover:bg-subtle hover:text-ink'
                          }`
                        }
                      >
                        <Icon size={16} aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </nav>

        {/* User Summary Footer */}
        <div className="mt-4 border-t border-hairline pt-4">
          <div className="flex items-center gap-3 px-1">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-navy text-xs font-semibold text-white dark:text-slate-900">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{user?.fullName}</p>
              <p className="truncate text-xs text-muted">{user?.roles.join(' · ')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-subtle"
          >
            <LogOut size={14} aria-hidden="true" />
            <span>{isPreviewSession ? 'Exit preview' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation backdrop"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
        />
      )}

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-hairline bg-surface/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-muted hover:bg-subtle hover:text-ink lg:hidden"
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm truncate">
              <span className="text-muted hidden sm:inline">
                {isAdminShell ? 'Admin Console' : 'Workspace'}
              </span>
              <span className="text-muted hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-ink truncate">{sectionLabel}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle />
          </div>
        </header>

        {isPreviewSession && (
          <div className="border-b border-hairline bg-accent-tint px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs">
              <p className="font-medium text-accent-ink">
                Interactive UI preview using sample data — switch roles to inspect every workflow:
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['OWNER', 'CONTRIBUTOR', 'REVIEWER', 'ADMIN'] as const).map((r) => {
                  const active = user?.roles[0] === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        enterPreviewSession(r);
                        navigate(r === 'ADMIN' ? '/admin/overview' : '/dashboard');
                      }}
                      className={`rounded px-2.5 py-1 font-medium transition-colors ${
                        active
                          ? 'bg-accent text-white'
                          : 'bg-surface text-ink border border-hairline hover:border-accent'
                      }`}
                    >
                      {r.charAt(0) + r.slice(1).toLowerCase()}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {signOutError && (
          <p
            role="alert"
            className="mx-auto mt-4 max-w-7xl px-4 text-sm text-rose-700 dark:text-rose-300"
          >
            {signOutError}
          </p>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </main>

        <footer className="border-t border-hairline px-4 py-4 text-center text-xs text-muted sm:px-6 lg:px-8">
          Blockchain anchoring can help reveal changes to records; it does not prove that submitted information is true.
        </footer>
      </div>
    </div>
  );
}
