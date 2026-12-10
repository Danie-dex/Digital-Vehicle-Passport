import { useState } from 'react'
import {
  Activity,
  Building2,
  CarFront,
  ClipboardCheck,
  Fingerprint,
  LayoutDashboard,
  Menu,
  Users,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'

const navigation: { label: string; to: string; icon: LucideIcon }[] = [
  { label: 'Overview', to: '/admin/overview', icon: LayoutDashboard },
  {
    label: 'Contributor Applications',
    to: '/admin/contributors',
    icon: Building2,
  },
  { label: 'Submission Reviews', to: '/admin/reviews', icon: ClipboardCheck },
  { label: 'Vehicle Management', to: '/admin/vehicles', icon: CarFront },
  { label: 'User Management', to: '/admin/users', icon: Users },
  { label: 'Audit Logs', to: '/admin/audit', icon: Activity },
]

export function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  async function handleLogout() {
    setLogoutError(null)
    try {
      await logout()
      navigate('/admin/login', { replace: true })
    } catch {
      setLogoutError('Unable to sign out. Please try again.')
    }
  }

  return (
    <div className="min-h-screen bg-background text-on-background lg:pl-64">
      <aside
        aria-label="Administrator navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-secondary bg-primary px-4 py-5 text-on-primary ${
          menuOpen ? 'block' : 'hidden'
        } lg:flex`}
      >
        <div className="flex items-center justify-between">
          <Link
            className="flex items-center gap-3"
            onClick={() => setMenuOpen(false)}
            to="/admin/overview"
          >
            <span className="grid size-9 place-items-center rounded-md bg-accent text-on-accent">
              <Fingerprint aria-hidden="true" size={20} />
            </span>
            <span>
              <span className="block text-title-md font-semibold">DVPS</span>
              <span className="block text-label-sm text-primary-soft">
                Admin Console
              </span>
            </span>
          </Link>
          <button
            aria-label="Close navigation"
            className="rounded-md p-2 text-primary-soft hover:bg-secondary hover:text-on-primary lg:hidden"
            onClick={() => setMenuOpen(false)}
            type="button"
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div>

        <nav aria-label="Admin sections" className="mt-8 flex-1 space-y-1">
          {navigation.map(({ label, to, icon: Icon }) => (
            <NavLink
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-label-lg transition-colors duration-120 ${
                  isActive
                    ? 'bg-secondary text-on-primary'
                    : 'text-primary-soft hover:bg-secondary hover:text-on-primary'
                }`
              }
              key={to}
              onClick={() => setMenuOpen(false)}
              to={to}
            >
              <Icon aria-hidden="true" size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-secondary pt-4">
          <p className="text-label-sm text-primary-soft">Signed in as</p>
          <p className="mt-1 truncate text-body-sm font-medium">{user?.fullName}</p>
          <button
            className="mt-3 w-full rounded-md bg-secondary px-3 py-2 text-label-md text-on-secondary hover:bg-accent-dark"
            onClick={() => void handleLogout()}
            type="button"
          >
            Sign out
          </button>
          {logoutError && (
            <p className="mt-2 text-body-sm text-danger" role="alert">
              {logoutError}
            </p>
          )}
        </div>
      </aside>

      {menuOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-primary/35 lg:hidden"
          onClick={() => setMenuOpen(false)}
          type="button"
        />
      )}

      <div className="min-h-screen">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              aria-label="Open navigation"
              className="rounded-md p-2 text-primary hover:bg-surface-subtle lg:hidden"
              onClick={() => setMenuOpen(true)}
              type="button"
            >
              <Menu aria-hidden="true" size={20} />
            </button>
            <p className="text-label-lg font-medium text-primary">
              Platform Administration
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-full bg-primary text-label-md font-medium text-on-primary">
              {user?.fullName
                .split(/\s+/)
                .map((part) => part[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <span className="hidden text-label-md text-on-surface sm:inline">
              {user?.fullName}
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
