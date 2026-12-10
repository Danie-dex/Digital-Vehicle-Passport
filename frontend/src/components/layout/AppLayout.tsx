import { useState } from 'react'
import {
  Activity,
  ClipboardCheck,
  FilePlus2,
  Fingerprint,
  Gauge,
  LayoutDashboard,
  Menu,
  Search,
  Settings,
  Users,
  X,
  CarFront,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import type { AuthRole } from '../../services/auth'

type NavigationLink = {
  label: string
  to: string
  icon: LucideIcon
  roles?: AuthRole[]
  excludeRoles?: AuthRole[]
}

const navigation: { label: string; links: NavigationLink[] }[] = [
  {
    label: 'Overview',
    links: [
      {
        label: 'Dashboard',
        to: '/dashboard',
        icon: LayoutDashboard,
        excludeRoles: ['ADMIN'],
      },
      {
        label: 'Vehicles',
        to: '/vehicles',
        icon: CarFront,
        roles: ['OWNER', 'ADMIN'],
        excludeRoles: ['ADMIN'],
      },
      { label: 'Verify passport', to: '/verify', icon: Search },
    ],
  },
  {
    label: 'Records',
    links: [
      {
        label: 'Contributor application',
        to: '/contributor/apply',
        icon: FilePlus2,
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
      { label: 'Overview', to: '/admin/overview', icon: LayoutDashboard, roles: ['ADMIN'] },
      { label: 'Contributors', to: '/admin/contributors', icon: Users, roles: ['ADMIN'] },
      { label: 'Submission reviews', to: '/review/events', icon: ClipboardCheck, roles: ['ADMIN'] },
      { label: 'Vehicle management', to: '/vehicles', icon: CarFront, roles: ['ADMIN'] },
      { label: 'User access', to: '/admin/users', icon: Settings, roles: ['ADMIN'] },
      { label: 'Audit log', to: '/admin/audit', icon: Activity, roles: ['ADMIN'] },
    ],
  },
]

function getWorkspaceTitle(pathname: string): string {
  if (pathname.startsWith('/admin/overview')) return 'Administrator overview'
  if (pathname.startsWith('/admin/contributors')) return 'Contributor management'
  if (pathname.startsWith('/admin/users')) return 'User access'
  if (pathname.startsWith('/admin/audit')) return 'Audit log'
  if (pathname.startsWith('/review')) return 'Reviewer workspace'
  if (pathname.startsWith('/events')) return 'Contributor workspace'
  if (pathname.startsWith('/vehicles')) return 'Vehicle owner workspace'
  if (pathname.startsWith('/verify')) return 'Public verification'
  return 'Workspace'
}

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const workspaceTitle = getWorkspaceTitle(location.pathname)

  async function handleLogout() {
    setLogoutError(null)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setLogoutError('Unable to sign out. Please try again.')
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 lg:pl-64">
      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-800 bg-slate-950 px-4 py-5 ${
          menuOpen ? 'block' : 'hidden'
        } lg:block`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between">
            <Link
              aria-label="Digital Vehicle Passport home"
              className="flex items-center gap-3"
              onClick={() => setMenuOpen(false)}
              to="/"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-primary text-on-primary">
                <Fingerprint aria-hidden="true" size={22} />
              </span>
              <span>
                <span className="block text-xs font-bold tracking-[0.12em] text-white">
                  VEHICLE PASSPORT
                </span>
                <span className="block text-xs text-slate-500">Lifecycle records</span>
              </span>
            </Link>
            <button
              aria-label="Close navigation menu"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
              onClick={() => setMenuOpen(false)}
              type="button"
            >
              <X aria-hidden="true" size={20} />
            </button>
          </div>

          <Link
            className="mt-8 inline-flex items-center gap-2 rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-300 transition hover:border-cyan-300/50 hover:text-cyan-200"
            onClick={() => setMenuOpen(false)}
            to="/"
          >
            <Gauge aria-hidden="true" size={16} />
            Public home
          </Link>

          <nav aria-label="Workspace sections" className="mt-8 flex-1 space-y-7">
            {navigation.map((section) => {
              const links = section.links.filter(
                (link) =>
                  (!link.roles ||
                    link.roles.some((role) => user?.roles.includes(role))) &&
                  (!link.excludeRoles ||
                    !link.excludeRoles.some((role) => user?.roles.includes(role))),
              )
              if (links.length === 0) return null

              return (
                <section aria-label={section.label} key={section.label}>
                  <h2 className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    {section.label}
                  </h2>
                  <ul className="space-y-1">
                    {links.map(({ icon: Icon, label, to }) => (
                      <li key={to}>
                        <NavLink
                          className={({ isActive }) =>
                            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                              isActive
                                ? 'bg-cyan-300/10 font-medium text-cyan-200'
                                : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                            }`
                          }
                          onClick={() => setMenuOpen(false)}
                          to={to}
                        >
                          <Icon aria-hidden="true" size={18} />
                          {label}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </nav>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Activity aria-hidden="true" className="text-cyan-300" size={16} />
              Signed in
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              {user?.fullName}
            </p>
            <p className="mt-1 text-xs text-slate-500">{user?.roles.join(', ')}</p>
            <button
              className="mt-3 inline-flex text-sm font-medium text-cyan-300 hover:text-cyan-200"
              onClick={() => void handleLogout()}
              type="button"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {menuOpen && (
        <button
          aria-label="Close navigation menu"
          className="fixed inset-0 z-30 bg-primary/35 lg:hidden"
          onClick={() => setMenuOpen(false)}
          type="button"
        />
      )}

      <div className="min-h-screen">
        <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
            <div className="flex items-center gap-3">
              <button
                aria-expanded={menuOpen}
                aria-label="Open navigation menu"
                className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
                onClick={() => setMenuOpen(true)}
                type="button"
              >
                <Menu aria-hidden="true" size={20} />
              </button>
              <div>
                <p className="text-sm font-medium text-white">{workspaceTitle}</p>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Digital Vehicle Passport
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-slate-400 sm:inline">{user?.fullName}</span>
              <button
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-cyan-300 hover:text-cyan-200"
                onClick={() => void handleLogout()}
                type="button"
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        {logoutError && (
          <p aria-live="polite" className="mx-auto mt-4 max-w-7xl px-4 text-sm text-rose-200" role="alert">
            {logoutError}
          </p>
        )}

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-10">
          <Outlet />
        </main>

        <footer className="border-t border-slate-800 px-4 py-5 text-center text-xs text-slate-500 sm:px-6 lg:px-10">
          Blockchain anchoring can help reveal changes to records; it does not
          prove that submitted information is true.
        </footer>
      </div>
    </div>
  )
}
